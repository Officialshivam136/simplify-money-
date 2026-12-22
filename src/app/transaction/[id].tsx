import React, { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { formatMoney, Transaction } from '../../core';
import { readSnapshot, visibleTransaction } from '../../sync';

export default function TransactionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [row, setRow] = useState<Transaction | undefined>(() => visibleTransaction(id));
  useEffect(() => { if (!row) AsyncStorage.getItem('track-api-url').then(url => readSnapshot(url || process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:4010')).then(snapshot => setRow(snapshot.rows[id])); }, [id, row]);
  return <SafeAreaView style={styles.root}><ScrollView contentContainerStyle={styles.content}>
    <Pressable onPress={() => router.back()} accessibilityRole="button"><Text style={styles.back}>‹ Back to Track</Text></Pressable>
    {!row ? <Text>Transaction unavailable</Text> : <>
      <Text style={styles.title}>{row.merchant}</Text>
      <Text style={styles.amount}>{row.direction === 'debit' ? '−' : '+'}{formatMoney(row.amountMinor, row.currency)}</Text>
      {row.currency !== 'INR' && row.inrMinor != null && <Text>INR equivalent {formatMoney(row.inrMinor)}</Text>}
      {Object.entries({ Date: new Date(row.occurredAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }), Account: row.accountId, Category: row.category ?? 'Uncategorized', Status: row.status, Direction: row.direction, Currency: row.currency, ID: row.id }).map(([label, value]) => <View key={label} style={styles.field}><Text style={styles.label}>{label}</Text><Text selectable>{value}</Text></View>)}
    </>}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: '#fff' }, content: { padding: 20, gap: 14 }, back: { color: '#174b8c' }, title: { fontSize: 28, fontWeight: '700' }, amount: { fontSize: 26, fontWeight: '700' }, field: { borderBottomWidth: 1, borderBottomColor: '#e5e9ed', paddingBottom: 9, gap: 4 }, label: { color: '#687786', fontSize: 12 } });
