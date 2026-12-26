import { execSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadEnvMap() {
  const map = { ...process.env };
  const envFile = path.join(root, '.env');
  if (fs.existsSync(envFile)) {
    for (const rawLine of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const idx = line.indexOf('=');
      if (idx === -1) continue;
      const key = line.slice(0, idx).trim();
      const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      if (!(key in map) || map[key] === '') {
        map[key] = val;
      }
    }
  }
  return map;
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

async function checkHttp(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false, status: 0 };
  }
}

function report(label, status, detail) {
  const tag = status === 'PASS' ? '[PASS]' : status === 'WARN' ? '[WARN]' : '[FAIL]';
  console.log(`${tag.padEnd(7)} ${label.padEnd(28)} ${detail}`);
}

async function main() {
  console.log('\n=== DocuMind AI System Doctor ===\n');
  const env = loadEnvMap();
  let failures = 0;

  // 1. Environment variables (never print secret values!)
  const envExists = fs.existsSync(path.join(root, '.env'));
  const requiredKeys = [
    'DATABASE_URL',
    'REDIS_URL',
    'MINIO_ENDPOINT',
    'MINIO_BUCKET',
    'JWT_ACCESS_SECRET',
    'JWT_REFRESH_SECRET',
    'WEBHOOK_ENCRYPTION_KEY',
    'INTERNAL_SERVICE_TOKEN',
  ];
  const missingKeys = requiredKeys.filter((k) => !env[k]);
  if (!envExists) {
    report('Environment (.env)', 'WARN', '.env file missing (run pnpm setup or copy .env.example)');
  } else if (missingKeys.length > 0) {
    failures += 1;
    report('Environment (.env)', 'FAIL', `Missing keys: ${missingKeys.join(', ')}`);
  } else {
    const geminiSet = Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim());
    report(
      'Environment (.env)',
      geminiSet ? 'PASS' : 'WARN',
      geminiSet
        ? 'Required variables present; GEMINI_API_KEY configured'
        : 'Required variables present; GEMINI_API_KEY is empty (live AI extraction disabled)',
    );
  }

  // 2. Node and pnpm versions
  let pnpmVer = 'missing';
  try {
    pnpmVer = execSync('pnpm --version', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    report('Node & pnpm', 'PASS', `Node ${process.version}, pnpm ${pnpmVer}`);
  } catch {
    failures += 1;
    report('Node & pnpm', 'FAIL', `Node ${process.version}, pnpm not found`);
  }

  // 3. Python environment
  const venvPy =
    process.platform === 'win32'
      ? path.join(root, 'services', 'ai-service', '.venv', 'Scripts', 'python.exe')
      : path.join(root, 'services', 'ai-service', '.venv', 'bin', 'python');
  if (fs.existsSync(venvPy)) {
    try {
      const pyVer = execSync(`"${venvPy}" --version`, { encoding: 'utf8' }).trim();
      report('Python AI Environment', 'PASS', `${pyVer} (.venv ready)`);
    } catch {
      failures += 1;
      report('Python AI Environment', 'FAIL', '.venv python failed to execute');
    }
  } else {
    failures += 1;
    report('Python AI Environment', 'FAIL', 'services/ai-service/.venv missing (run pnpm setup)');
  }

  // 4. Prisma Client
  const prismaClientDir = path.join(root, 'apps', 'api', 'node_modules', '@prisma', 'client');
  if (fs.existsSync(prismaClientDir)) {
    report('Prisma Client', 'PASS', 'Generated in apps/api workspace');
  } else {
    failures += 1;
    report('Prisma Client', 'FAIL', 'Missing (run pnpm --filter @documind/api db:generate)');
  }

  // 5. Frontend build availability
  const webDist = path.join(root, 'apps', 'web', 'dist', 'index.html');
  if (fs.existsSync(webDist)) {
    report('Frontend Build', 'PASS', 'apps/web/dist/index.html present');
  } else {
    report('Frontend Build', 'WARN', 'apps/web/dist not built yet (run pnpm build)');
  }

  // 6. Database connection
  try {
    const dbUrl = new URL(env.DATABASE_URL || 'postgresql://localhost:5432/documind');
    const dbOk = await checkTcp(dbUrl.hostname || 'localhost', Number(dbUrl.port || 5432));
    report(
      'PostgreSQL Connection',
      dbOk ? 'PASS' : 'WARN',
      dbOk
        ? `Reachable at ${dbUrl.hostname}:${dbUrl.port || 5432}`
        : `Not reachable at ${dbUrl.hostname}:${dbUrl.port || 5432} (start with pnpm dev:infra)`,
    );
  } catch {
    failures += 1;
    report('PostgreSQL Connection', 'FAIL', 'Malformed DATABASE_URL');
  }

  // 7. Redis connection
  try {
    const redisUrl = new URL(env.REDIS_URL || 'redis://localhost:6379');
    const redisOk = await checkTcp(redisUrl.hostname || 'localhost', Number(redisUrl.port || 6379));
    report(
      'Redis Connection',
      redisOk ? 'PASS' : 'WARN',
      redisOk
        ? `Reachable at ${redisUrl.hostname}:${redisUrl.port || 6379}`
        : `Not reachable at ${redisUrl.hostname}:${redisUrl.port || 6379} (start with pnpm dev:infra)`,
    );
  } catch {
    failures += 1;
    report('Redis Connection', 'FAIL', 'Malformed REDIS_URL');
  }

  // 8. MinIO connection
  const minioHost = env.MINIO_ENDPOINT || 'localhost';
  const minioPort = Number(env.MINIO_PORT || 9000);
  const minioProtocol = env.MINIO_USE_SSL === 'true' ? 'https' : 'http';
  const minioHealth = await checkHttp(`${minioProtocol}://${minioHost}:${minioPort}/minio/health/live`);
  report(
    'MinIO Connection',
    minioHealth.ok ? 'PASS' : 'WARN',
    minioHealth.ok
      ? `Healthy at ${minioHost}:${minioPort}`
      : `Not reachable at ${minioHost}:${minioPort} (start with pnpm dev:infra)`,
  );

  // 9. AI service health
  const aiUrl = env.AI_SERVICE_URL || 'http://localhost:8000';
  const aiHealth = await checkHttp(`${aiUrl}/health`);
  report(
    'AI Service Health',
    aiHealth.ok ? 'PASS' : 'WARN',
    aiHealth.ok ? `Healthy at ${aiUrl}/health` : `Not running at ${aiUrl} (starts with pnpm dev)`,
  );

  // 10. API health
  const apiUrl = env.API_BASE_URL || `http://localhost:${env.API_PORT || 4000}`;
  const apiHealth = await checkHttp(`${apiUrl}/api/v1/health`);
  report(
    'API Health',
    apiHealth.ok ? 'PASS' : 'WARN',
    apiHealth.ok
      ? `Healthy at ${apiUrl}/api/v1/health`
      : `Not running or degraded at ${apiUrl}/api/v1/health (status ${apiHealth.status || 'unreachable'})`,
  );

  console.log('');
  if (failures > 0) {
    console.log(`Doctor finished with ${failures} blocking configuration failure(s).`);
    process.exit(1);
  }
  console.log('Doctor finished: core local toolchain verified (WARN items indicate runtime services not currently started).');
}

void main();
