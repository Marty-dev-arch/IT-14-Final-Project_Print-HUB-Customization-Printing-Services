import cluster from 'node:cluster';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from './createApp.js';

const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const port = Number(process.env.PORT || 3001);
const rawWorkers = process.env.CLUSTER_WORKERS?.trim().toLowerCase();
const workerCount = rawWorkers === 'auto'
  ? Math.max(1, os.availableParallelism?.() ?? os.cpus().length)
  : Math.max(1, Number.parseInt(rawWorkers || '1', 10) || 1);

if (workerCount > 1 && cluster.isPrimary) {
  console.log(`[rjhub-backend] primary ${process.pid} starting ${workerCount} workers on port ${port}`);
  for (let i = 0; i < workerCount; i += 1) {
    cluster.fork({ ...process.env, INSTANCE_ID: `worker-${i + 1}` });
  }
  cluster.on('exit', (worker) => {
    console.warn(`[rjhub-backend] worker ${worker.process.pid} exited; respawning`);
    cluster.fork();
  });
} else {
  const app = createApp();
  const server = app.listen(port, () => {
    console.log(`[rjhub-backend] listening on http://localhost:${port} (pid=${process.pid})`);
  });
  // Keep connections open slightly longer than typical LB idle timeouts (60s) to prevent 502s.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
}
