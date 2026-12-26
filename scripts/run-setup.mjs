import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';

const result = isWin
  ? spawnSync('powershell.exe', ['-ExecutionPolicy', 'Bypass', '-File', path.join(root, 'scripts', 'setup.ps1')], {
      stdio: 'inherit',
      cwd: root,
    })
  : spawnSync('bash', [path.join(root, 'scripts', 'setup.sh')], {
      stdio: 'inherit',
      cwd: root,
    });

process.exit(result.status ?? 1);
