#!/usr/bin/env node
// Runs a server (starter or solution) and the browser app together. Ctrl-C
// stops both. Usage: node tools/run.mjs <starter|solution> <practice|start|dev>
import { createServer } from 'node:net';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import concurrently from 'concurrently';

const [project, script] = process.argv.slice(2);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Starting the starter while the solution is still running is the easiest
// mistake to make in this course, and Node's own error for it is a wall of text.
for (const port of [4000, 4200]) {
  if (await inUse(port)) {
    console.error(`\nPort ${port} is already in use. Is another copy still running? Press Ctrl-C in that terminal, then try again.\n`);
    process.exit(1);
  }
}

console.log(`\nStarting ${project}/. When it's ready, open http://localhost:4200\n`);

const { result } = concurrently(
  [
    { name: project, command: `npm run ${script} -w ${project}`, prefixColor: 'blue', cwd: root },
    { name: 'client', command: 'npm start --prefix client', prefixColor: 'green', cwd: root },
  ],
  { killOthersOn: ['failure', 'success'] },
);
result.then(() => process.exit(0), () => process.exit(1));

function inUse(port) {
  return new Promise((done) => {
    const probe = createServer();
    probe.once('error', (err) => done(err.code === 'EADDRINUSE'));
    probe.once('listening', () => probe.close(() => done(false)));
    probe.listen(port);
  });
}
