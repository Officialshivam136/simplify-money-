import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalize, totals, monthKey } from '../src/core';
import initial from '../../mock-api/fixtures/transactions.json';
import changes from '../../mock-api/fixtures/changes.json';
import checkpoint from '../../mock-api/fixtures/checkpoint.json';

test('normalizes legacy transactions and preserves exact minor units', () => {
  const legacy = initial.find((item: any) => item.txn_time) as any;
  const row = normalize(legacy);
  assert.equal(row.amountMinor, Math.round(Number(legacy.amount) * 100));
  assert.equal(row.accountId, `acc_${legacy.account}`);
  assert.equal(row.merchant, legacy.merchant_name);
});

test('uses the Indian calendar month', () => {
  assert.equal(monthKey('2026-09-30T20:00:00Z'), '2026-10');
});

test('latest update wins and all checkpoint totals match', () => {
  const rows = new Map(initial.map((raw: any) => [raw.id, normalize(raw)]));
  const versions = new Map([...rows].map(([id, row]) => [id, row.updatedAt]));
  for (const raw of changes as any[]) {
    if (versions.has(raw.id) && raw.updated_at < versions.get(raw.id)!) continue;
    if (raw.deleted) rows.delete(raw.id);
    else rows.set(raw.id, normalize(raw));
    versions.set(raw.id, raw.updated_at);
  }
  assert.equal(rows.size, checkpoint.transaction_count);
  const actual = totals([...rows.values()]);
  for (const [month, expected] of Object.entries(checkpoint.months)) {
    assert.equal((actual[month].spend / 100).toFixed(2), expected.spend, `${month} spend`);
    assert.equal((actual[month].income / 100).toFixed(2), expected.income, `${month} income`);
  }
});
