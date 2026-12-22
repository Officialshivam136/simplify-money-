const { spawn, spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const root = path.resolve(__dirname, '..');
const mockPath = path.resolve(root, '../mock-api');
if (!fs.existsSync(path.join(mockPath, 'server.js'))) {
  const clone = spawnSync('git', ['clone', 'https://github.com/Simplify-Money/track-api-mock.git', mockPath], { stdio: 'inherit', shell: process.platform === 'win32' });
  if (clone.status !== 0) process.exit(clone.status || 1);
}
const api = spawn(process.execPath, [path.join(mockPath, 'server.js')], { cwd: mockPath, stdio: 'inherit' });
const expo = spawn(process.execPath, [require.resolve('expo/bin/cli'), 'start'], { cwd: root, stdio: 'inherit', env: process.env });

let closing = false;
function close() {
  if (closing) return;
  closing = true;
  api.kill();
  expo.kill();
}
process.on('SIGINT', close);
process.on('SIGTERM', close);
api.on('exit', close);
expo.on('exit', close);
