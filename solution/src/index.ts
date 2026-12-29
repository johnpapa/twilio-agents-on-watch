import './env.js';
import express from 'express';
import cors from 'cors';
import { randomUUID } from 'node:crypto';
import { initDb } from './db.js';
import { getChannel } from './sse.js';
import { runAgent } from './agent/index.js';
import { setActiveRunId, setAwaitingDecisionFrom } from './agent/conversation.js';
import { startReachablePoller } from './reachable.js';
import { resetFakePhone } from './practice/fake-phone.js';
import { PRACTICE } from './practice/pace.js';
import { runWithoutModel } from './agent/no-model.js';
import { hasModelKey } from './agent/index.js';

const PORT = Number(process.env.PORT ?? 4000);

initDb();
console.log(`[db] seeded fresh demo db${PRACTICE ? ' (practice mode)' : ''}`);

let latestRunId = '';

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, mock: PRACTICE, noModel: !PRACTICE && !hasModelKey() });
});

app.post('/api/run', (req, res) => {
  const prompt = String(req.body?.prompt ?? '').trim();
  if (!prompt) {
    res.status(400).json({ error: 'prompt is required' });
    return;
  }

  // Reseed before every run, not just on server boot. Without this, the
  // second rehearsal in the same `npm start` session would find the
  // customers already notified by the first run and the demo would go
  // sideways -- same demo every single run, not just every restart.
  initDb();
  console.log('[db] reseeded for new run');

  const runId = randomUUID();
  latestRunId = runId;
  setActiveRunId(runId);
  // A run that failed partway may have left this set.
  setAwaitingDecisionFrom(null);
  if (PRACTICE) resetFakePhone();

  // Same tools either way. With a model key, a model decides when to ask a
  // human; without one, and always in practice mode, an `if` does.
  const runner = hasModelKey() ? runAgent(runId, prompt) : runWithoutModel(runId, prompt);
  runner.catch((err) => {
    console.error(`[run ${runId}] failed:`, err instanceof Error ? err.message : err);
    // Stop holding their texts for a decision this run will never use. A newer
    // run may have started and be waiting for its own.
    if (runId === latestRunId) setAwaitingDecisionFrom(null);
  });

  res.json({ runId, mock: PRACTICE, noModel: !PRACTICE && !hasModelKey() });
});

app.get('/api/stream/:runId', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders?.();

  const channel = getChannel(req.params.runId);
  channel.subscribe(res);

  const heartbeat = setInterval(() => res.write(': ping\n\n'), 15000);

  req.on('close', () => {
    clearInterval(heartbeat);
    channel.unsubscribe(res);
  });
});

app.listen(PORT, (err) => {
  // Express 5 reports a busy port here instead of throwing.
  if (err) {
    console.error(`[server] couldn't start on port ${PORT}: ${err.message}`);
    process.exit(1);
  }
  console.log(`[server] listening on http://localhost:${PORT}${PRACTICE ? ' [PRACTICE MODE]' : ''}`);
  startReachablePoller();
});
