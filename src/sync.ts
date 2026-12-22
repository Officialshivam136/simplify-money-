import AsyncStorage from '@react-native-async-storage/async-storage';
import { normalize, Transaction } from './core';

const KEY = 'track-cache-v1';
export type Snapshot = { rows: Record<string, Transaction>; token: string | null; updatedAt: string | null };
export const emptySnapshot = (): Snapshot => ({ rows: {}, token: null, updatedAt: null });
let visibleSnapshot = emptySnapshot();
export function publishSnapshot(snapshot: Snapshot) { visibleSnapshot = snapshot; return snapshot; }
export function visibleTransaction(id: string) { return visibleSnapshot.rows[id]; }

export async function readSnapshot(base: string): Promise<Snapshot> {
  const value = await AsyncStorage.getItem(`${KEY}:${base}`);
  if (!value) return emptySnapshot();
  try { return publishSnapshot(JSON.parse(value) as Snapshot); } catch { return emptySnapshot(); }
}

type Storage = Pick<typeof AsyncStorage, 'setItem'>;
type Fetcher = typeof fetch;

async function request(url: string, fetcher: Fetcher): Promise<any> {
  for (let attempt = 0; attempt < 6; attempt++) {
    const response = await fetcher(url);
    if (response.ok) return response.json();
    if (response.status === 410) { const error = new Error('Sync token expired'); (error as any).status = 410; throw error; }
    if (![429, 500, 502, 503, 504].includes(response.status) || attempt === 5) throw new Error(`Server returned ${response.status}`);
    const retrySeconds = Number(response.headers.get('Retry-After'));
    await new Promise(resolve => setTimeout(resolve, Number.isFinite(retrySeconds) && retrySeconds > 0 ? retrySeconds * 1000 : Math.min(800 * 2 ** attempt, 8000)));
  }
  throw new Error('Retry limit reached');
}

async function collect(base: string, route: string, seed: Snapshot, onPage: (snapshot: Snapshot) => void, fetcher: Fetcher): Promise<Snapshot> {
  const rows = { ...seed.rows };
  const versions: Record<string, string> = Object.fromEntries(Object.entries(rows).map(([id, row]) => [id, row.updatedAt]));
  let cursor: string | null = null;
  let token = seed.token;
  const seenCursors = new Set<string>();
  do {
    const params = new URLSearchParams({ limit: '100' });
    if (cursor) params.set('cursor', cursor);
    const page = await request(`${base}${route}&${params.toString()}`, fetcher);
    for (const raw of page.items) {
      const id = String(raw.id);
      if (versions[id] && raw.updated_at && versions[id] > raw.updated_at) continue;
      if (raw.deleted) delete rows[id];
      else rows[id] = normalize(raw);
      versions[id] = String(raw.updated_at ?? rows[id]?.updatedAt ?? '');
    }
    cursor = page.next_cursor;
    if (cursor) {
      if (seenCursors.has(cursor)) throw new Error('Repeated page cursor');
      seenCursors.add(cursor);
    }
    if (!cursor) token = page.sync_token;
    onPage(publishSnapshot({ rows: { ...rows }, token: seed.token, updatedAt: seed.updatedAt }));
  } while (cursor);
  return { rows, token, updatedAt: new Date().toISOString() };
}

export async function synchronize(base: string, current: Snapshot, onPage: (snapshot: Snapshot) => void, storage: Storage = AsyncStorage, fetcher: Fetcher = fetch): Promise<Snapshot> {
  let result: Snapshot;
  try {
    if (current.token) result = await collect(base, `/v1/transactions/changes?since=${encodeURIComponent(current.token)}`, current, onPage, fetcher);
    else {
      const full = await collect(base, '/v1/transactions?source=app', emptySnapshot(), onPage, fetcher);
      result = await collect(base, `/v1/transactions/changes?since=${encodeURIComponent(full.token!)}`, full, onPage, fetcher);
    }
  } catch (error) {
    if ((error as any).status !== 410) throw error;
    const full = await collect(base, '/v1/transactions?source=app', emptySnapshot(), onPage, fetcher);
    result = await collect(base, `/v1/transactions/changes?since=${encodeURIComponent(full.token!)}`, full, onPage, fetcher);
  }
  await storage.setItem(`${KEY}:${base}`, JSON.stringify(result));
  return publishSnapshot(result);
}
