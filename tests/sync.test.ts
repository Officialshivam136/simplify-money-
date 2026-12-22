import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptySnapshot, synchronize } from '../src/sync';

const row = (id: string, amount: number, updatedAt: string) => ({ id, account_id: 'acc_1', occurred_at: '2026-10-01T00:00:00Z', direction: 'debit', amount_minor: amount, currency: 'INR', merchant: id, category: 'FOOD', status: 'POSTED', updated_at: updatedAt });
const ok = (body: unknown) => ({ ok: true, json: async () => body, headers: { get: () => null } }) as unknown as Response;

test('full sync deduplicates boundaries and keeps newest change', async () => {
  const saved: string[] = [];
  const pages = [
    { items: [row('a', 100, '2026-10-01T01:00:00Z')], next_cursor: 'one', sync_token: 'full' },
    { items: [row('a', 100, '2026-10-01T01:00:00Z'), row('b', 200, '2026-10-01T01:00:00Z')], next_cursor: null, sync_token: 'full' },
    { items: [row('a', 300, '2026-10-01T03:00:00Z'), row('a', 150, '2026-10-01T02:00:00Z')], next_cursor: null, sync_token: 'after' },
  ];
  const result = await synchronize('http://test', emptySnapshot(), () => {}, { setItem: async (_, value) => { saved.push(value); } }, async () => ok(pages.shift()) as any);
  assert.equal(Object.keys(result.rows).length, 2);
  assert.equal(result.rows.a.amountMinor, 300);
  assert.equal(result.token, 'after');
  assert.equal(saved.length, 1);
});

test('failed sync does not replace a saved snapshot', async () => {
  const current = { rows: { a: { ...row('a', 100, '2026-10-01T01:00:00Z'), amountMinor: 100, updatedAt: '2026-10-01T01:00:00Z' } as any }, token: 'after', updatedAt: '2026-10-01T01:00:00Z' };
  let writes = 0;
  await assert.rejects(synchronize('http://test', current, () => {}, { setItem: async () => { writes++; } }, async () => { throw new Error('offline'); }));
  assert.equal(writes, 0);
  assert.equal(current.rows.a.amountMinor, 100);
});

test('expired token triggers a full replacement sync', async () => {
  let calls = 0;
  const result = await synchronize('http://test', { rows: {}, token: 'expired', updatedAt: null }, () => {}, { setItem: async () => {} }, async () => {
    calls++;
    return calls === 1 ? ({ ok: false, status: 410 } as Response) : ok({ items: [row('new', 50, '2026-10-01T01:00:00Z')], next_cursor: null, sync_token: calls === 2 ? 'full' : 'after' });
  });
  assert.equal(result.rows.new.amountMinor, 50);
  assert.equal(result.token, 'after');
});
