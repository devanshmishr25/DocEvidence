import { execSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadRootEnv() {
  const merged = { ...process.env };
  const envFile = path.join(root, '.env');
  if (fs.existsSync(envFile)) {
    for (const rawLine of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const idx = line.indexOf('=');
      if (idx === -1) continue;
      const key = line.slice(0, idx).trim();
      const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      if (!(key in merged) || merged[key] === '') {
        merged[key] = val;
      }
    }
  }
  return merged;
}

function isDockerContainerRunning(name) {
  try {
    const out = execSync(`docker inspect -f "{{.State.Running}}" ${name}`, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return out === 'true';
  } catch {
    return false;
  }
}

async function isHttpUp(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

function isTcpOpen(host, port, timeoutMs = 1000) {
  return new Promise((resolve) => {
    const s = new net.Socket();
    s.setTimeout(timeoutMs);
    s.once('connect', () => {
      s.destroy();
      resolve(true);
    });
    s.once('timeout', () => {
      s.destroy();
      resolve(false);
    });
    s.once('error', () => {
      s.destroy();
      resolve(false);
    });
    s.connect(port, host);
  });
}

async function main() {
  const apiInDocker = isDockerContainerRunning('documind-api');
  const workerInDocker = isDockerContainerRunning('documind-worker');
  const aiInDocker = isDockerContainerRunning('documind-ai-service');
  const webInDocker = isDockerContainerRunning('documind-web');

  if (apiInDocker || workerInDocker || aiInDocker || webInDocker) {
    console.log(
      '[dev] Detected running DocuMind Docker app containers (api/worker/ai-service/web).',
    );
    console.log(
      '[dev] Refusing to start duplicate processes. Run `pnpm down` to stop Docker app containers, or open http://localhost directly.',
    );
    process.exit(0);
  }

  const childEnv = loadRootEnv();
  const children = [];
  const startProc = (label, cmd, args, cwd = root, useShell = process.platform === 'win32') => {
    const child = spawn(cmd, args, {
      cwd,
      env: childEnv,
      stdio: ['ignore', 'inherit', 'inherit'],
      shell: useShell,
    });
    child.on('exit', (code) => {
      if (code && code !== 0) {
        console.error(`[${label}] exited with code ${code}`);
      }
    });
    children.push(child);
  };

  const venvPy =
    process.platform === 'win32'
      ? path.join(root, 'services', 'ai-service', '.venv', 'Scripts', 'python.exe')
      : path.join(root, 'services', 'ai-service', '.venv', 'bin', 'python');

  if (!(await isHttpUp('http://127.0.0.1:8000/health'))) {
    if (fs.existsSync(venvPy)) {
      console.log('[dev] Starting Python AI Service on :8000...');
      startProc(
        'ai-service',
        venvPy,
        [
          '-m',
          'uvicorn',
          'app.main:app',
          '--host',
          '127.0.0.1',
          '--port',
          '8000',
          '--reload',
          '--reload-dir',
          'app',
        ],
        path.join(root, 'services', 'ai-service'),
        false,
      );
    } else {
      console.warn('[dev] Python .venv missing; skipping ai-service. Run pnpm setup first.');
    }
  } else {
    console.log('[dev] AI service already reachable on :8000; skipping duplicate launch.');
  }

  if (!(await isHttpUp('http://127.0.0.1:4000/api/v1/health'))) {
    console.log('[dev] Starting API server on :4000...');
    startProc('api', 'pnpm', ['--filter', '@documind/api', 'dev']);

    const redisUp = await isTcpOpen('127.0.0.1', 6379);
    if (redisUp) {
      console.log('[dev] Starting BullMQ worker...');
      startProc('worker', 'pnpm', ['--filter', '@documind/api', 'dev:worker']);
    } else {
      console.warn('[dev] Redis not reachable on 127.0.0.1:6379; skipping BullMQ worker (start infra with pnpm dev:infra).');
    }
  } else {
    console.log('[dev] API already reachable on :4000; skipping duplicate launch.');
  }

  console.log('[dev] Starting Vite frontend on :5173...');
  startProc('web', 'pnpm', ['--filter', '@documind/web', 'dev']);

  const shutdown = () => {
    for (const c of children) {
      c.kill('SIGINT');
    }
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

void main();
