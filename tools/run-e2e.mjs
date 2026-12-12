import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const url = 'http://127.0.0.1:4173/pulse-flop-faucet-guard/';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4173'], { stdio: 'ignore' });
let exitCode = 1;
try {
  let ready = false;
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      const response = await fetch(url);
      if (response.ok) { ready = true; break; }
    } catch { /* Local preview is starting. */ }
    await delay(250);
  }
  if (!ready) throw new Error('Local production preview did not start. Run npm run web:build first.');
  const tests = spawn(process.execPath, ['node_modules/playwright/cli.js', 'test'], {
    stdio: 'inherit', env: { ...process.env, E2E_EXTERNAL_SERVER: '1' }
  });
  exitCode = await new Promise(resolve => tests.once('exit', code => resolve(code ?? 1)));
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : 'E2E runner failed'}\n`);
} finally {
  server.kill();
}
process.exitCode = exitCode;
