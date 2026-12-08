import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Starts the Vite dev server and the BriefReady API together so `npm run dev`
 * behaves like a single command. Both write straight to this terminal.
 */
const root = resolve(import.meta.dirname, '..');
const children = [];

function run(name, command, args) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...process.env, FORCE_COLOR: '1' },
  });
  child.on('exit', (code, signal) => {
    if (signal) return;
    console.log(`[dev] ${name} exited with code ${code ?? 0}`);
    stopAll();
    process.exit(code ?? 0);
  });
  children.push(child);
}

function stopAll() {
  for (const child of children) {
    if (!child.killed) child.kill();
  }
}

process.on('SIGINT', () => {
  stopAll();
  process.exit(0);
});
process.on('SIGTERM', () => {
  stopAll();
  process.exit(0);
});

const tsxBin = resolve(root, 'node_modules', 'tsx', 'dist', 'cli.mjs');
if (!existsSync(tsxBin)) {
  console.error('[dev] tsx is not installed. Run: npm install');
  process.exit(1);
}

run('api', process.execPath, [tsxBin, 'watch', 'server/index.ts']);
run('web', process.execPath, [
  resolve(root, 'node_modules', 'vite', 'bin', 'vite.js'),
  '--host',
  '127.0.0.1',
  '--port',
  '5173',
  '--clearScreen',
  'false',
]);
