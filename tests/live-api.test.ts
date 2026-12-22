import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { test } from 'node:test';
import path from 'node:path';
import { totals } from '../src/core';
import { emptySnapshot, synchronize } from '../src/sync';
import checkpoint from '../../mock-api/fixtures/checkpoint.json';

test('syncs the actual mock API through all pages and changes', { timeout: 30000 }, async () => {
  const port = 4100 + Math.floor(Math.random() * 1000);
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, [path.resolve(__dirname, '../../mock-api/server.js')], {
    env: { ...process.env, PORT: String(port), SM_CALM: '1' }, stdio: 'ignore',
  });
  try {
    let ready = false;
    for (let attempt = 0; attempt < 50; attempt++) {
      try { ready = (await fetch(`${base}/v1/health`)).ok; if (ready) break; } catch {}
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.ok(ready, 'mock API started');
    let writes = 0;
    const snapshot = await synchronize(base, emptySnapshot(), () => {}, { setItem: async () => { writes++; } });
    assert.equal(Object.keys(snapshot.rows).length, checkpoint.transaction_count);
    assert.equal(writes, 1);
    const actual = totals(Object.values(snapshot.rows));
    for (const [month, expected] of Object.entries(checkpoint.months)) {
      assert.equal((actual[month].spend / 100).toFixed(2), expected.spend, `${month} spend`);
      assert.equal((actual[month].income / 100).toFixed(2), expected.income, `${month} income`);
    }
  } finally { server.kill(); }
});
