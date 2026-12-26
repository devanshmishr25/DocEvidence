import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const m = line.match(/^DATABASE_URL=(.+)$/);
      if (m?.[1]) return m[1].trim().replace(/^["']|["']$/g, '');
    }
  }
  return 'postgresql://documind:change_me_postgres_password@localhost:5432/documind?schema=public';
}

function checkTcp(host, port, timeoutMs = 2000) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => {
      socket.destroy();
      resolve(false);
    });
    socket.connect(port, host);
  });
}

async function waitForDatabase() {
  const dbUrl = new URL(loadDatabaseUrl());
  const host = dbUrl.hostname || 'localhost';
  const port = Number(dbUrl.port || 5432);
  const maxAttempts = 30;

  for (let i = 1; i <= maxAttempts; i += 1) {
    const ok = await checkTcp(host, port);
    if (ok) {
      console.log(`[db-ready] PostgreSQL reachable at ${host}:${port}`);
      return;
    }
    await new Promise((r) => setTimeout(r, 1500));
  }

  console.error(`[db-ready] PostgreSQL was not reachable at ${host}:${port} after ${maxAttempts} attempts.`);
  process.exit(1);
}

void waitForDatabase();
