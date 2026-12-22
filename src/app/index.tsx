import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, SafeAreaView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { formatMoney, monthKey, totals, Transaction } from '../core';
import { emptySnapshot, readSnapshot, Snapshot, synchronize } from '../sync';

const API = process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:4010';
type Item = { kind: 'header'; month: string; spend: number; income: number } | { kind: 'row'; row: Transaction };

export default function App() {
  const [snapshot, setSnapshot] = useState<Snapshot>(emptySnapshot());
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [apiUrl, setApiUrl] = useState(API);
  const syncActive = useRef(false);
  const activeApiUrl = useRef(API);

  async function refresh(current: Snapshot) {
    if (syncActive.current) return;
    syncActive.current = true;
    setBusy(true); setError(null);
    try {
      const endpoint = apiUrl.trim().replace(/\/+$/, '');
      await AsyncStorage.setItem('track-api-url', endpoint);
      const result = await synchronize(endpoint, endpoint === activeApiUrl.current ? current : emptySnapshot(), setSnapshot);
      activeApiUrl.current = endpoint;
      setSnapshot(result);
    }
    catch (cause) { setSnapshot(current); setError((cause as Error).message); }
    finally { syncActive.current = false; setBusy(false); }
  }

  useEffect(() => {
    AsyncStorage.getItem('track-api-url').then(async storedUrl => {
      const endpoint = storedUrl || API;
      const saved = await readSnapshot(endpoint);
      setSnapshot(saved);
      setApiUrl(endpoint);
      activeApiUrl.current = endpoint;
      syncActive.current = true; setBusy(true);
      synchronize(endpoint, saved, setSnapshot).then(setSnapshot).catch(cause => { setSnapshot(saved); setError((cause as Error).message); }).finally(() => { syncActive.current = false; setBusy(false); });
    }).catch(cause => setError((cause as Error).message));
  }, []);

  const rows = useMemo(() => Object.values(snapshot.rows).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || a.id.localeCompare(b.id)), [snapshot.rows]);
  const monthly = useMemo(() => totals(rows), [rows]);
  const data = useMemo<Item[]>(() => {
    const result: Item[] = []; let previous = '';
    for (const row of rows) {
      if (query && !row.merchant.toLowerCase().includes(query.toLowerCase())) continue;
      const month = monthKey(row.occurredAt);
      if (month !== previous) { result.push({ kind: 'header', month, spend: monthly[month].spend, income: monthly[month].income }); previous = month; }
      result.push({ kind: 'row', row });
    }
    return result;
  }, [rows, query, monthly]);

  return <SafeAreaView style={styles.root}>
    <View style={styles.top}><Text style={styles.title}>Track</Text><Text style={styles.muted}>{rows.length.toLocaleString('en-IN')} transactions {busy ? '· Syncing…' : ''}</Text>
      <TextInput style={styles.search} value={query} onChangeText={setQuery} placeholder="Search merchant" accessibilityLabel="Search transactions by merchant" />
      <TextInput style={styles.search} value={apiUrl} onChangeText={setApiUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" accessibilityLabel="Mock API URL" />
      <Pressable onPress={() => refresh(snapshot)} style={styles.button} accessibilityRole="button"><Text style={styles.buttonText}>Refresh</Text></Pressable>
      {snapshot.updatedAt && <Text style={styles.muted}>Last synced {new Date(snapshot.updatedAt).toLocaleString('en-IN')}</Text>}
      {error && <Text style={styles.error}>Sync failed. Saved transactions remain available. {error}</Text>}
    </View>
    <FlatList data={data} keyExtractor={item => item.kind === 'header' ? `month:${item.month}` : `txn:${item.row.id}`}
      renderItem={({ item }) => item.kind === 'header' ? <View style={styles.header}><Text style={styles.month}>{new Date(`${item.month}-01T00:00:00Z`).toLocaleString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</Text><Text>Spent {formatMoney(item.spend)} · Earned {formatMoney(item.income)}</Text></View>
        : <Pressable onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: item.row.id } })} style={styles.row} accessibilityRole="button"><View style={styles.rowText}><Text numberOfLines={1} style={styles.merchant}>{item.row.merchant}</Text><Text style={styles.muted}>{item.row.category ?? 'Uncategorized'} · {item.row.status}</Text></View><Text style={item.row.direction === 'debit' ? styles.debit : styles.credit}>{item.row.direction === 'debit' ? '−' : '+'}{formatMoney(item.row.amountMinor, item.row.currency)}</Text></Pressable>}
      ListEmptyComponent={<Text style={styles.empty}>{busy ? 'Loading transactions…' : query ? 'No matching transactions' : 'No transactions yet. Pull to refresh.'}</Text>}
      refreshing={busy} onRefresh={() => refresh(snapshot)} initialNumToRender={18} maxToRenderPerBatch={20} windowSize={9} />
  </SafeAreaView>;
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: '#fff' }, top: { padding: 16, gap: 8 }, title: { fontSize: 28, fontWeight: '700', color: '#172e44' }, muted: { color: '#687786', fontSize: 12 }, search: { borderWidth: 1, borderColor: '#d8e0e5', padding: 12, borderRadius: 10 }, button: { backgroundColor: '#173f74', padding: 10, borderRadius: 9, alignSelf: 'flex-start' }, buttonText: { color: '#fff', fontWeight: '600' }, error: { color: '#a72b2b' }, header: { backgroundColor: '#ecf2f5', padding: 14, gap: 4 }, month: { fontWeight: '700', fontSize: 17 }, row: { padding: 14, borderBottomWidth: 1, borderBottomColor: '#eef1f4', flexDirection: 'row', justifyContent: 'space-between', gap: 10 }, rowText: { flex: 1, gap: 4 }, merchant: { fontSize: 15, fontWeight: '500' }, debit: { color: '#a62828' }, credit: { color: '#14704a' }, empty: { padding: 24, color: '#687786' }, detail: { padding: 20, gap: 14 }, link: { color: '#174b8c' }, amount: { fontSize: 26, fontWeight: '700' }, field: { borderBottomWidth: 1, borderBottomColor: '#e5e9ed', paddingBottom: 9, gap: 4 } });
