#Requires -Version 5.1
<#
.SYNOPSIS
    Automated setup script for DocuMind AI on Windows PowerShell.
.DESCRIPTION
    Checks toolchain & ports, generates .env from .env.example (without overwriting
    an existing .env), generates secure random secrets, installs Node & Python deps,
    builds packages/apps, and optionally starts Docker infra & runs DB migrations.
#>
$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
Set-Location $RootDir

Write-Host "`n=== DocuMind AI Automated Setup (Windows) ===" -ForegroundColor Cyan

# 1. Toolchain Checks (never installs system binaries without user consent)
function Test-CommandExists($cmd) {
    return [bool](Get-Command $cmd -ErrorAction SilentlyContinue)
}

if (-not (Test-CommandExists "node")) {
    throw "Node.js (>=22) is required but was not found in PATH."
}
if (-not (Test-CommandExists "pnpm")) {
    throw "pnpm (>=10) is required. Enable via 'corepack enable' or 'npm install -g pnpm' and re-run."
}
if (-not (Test-CommandExists "python")) {
    throw "Python (>=3.11) is required but was not found in PATH."
}

$nodeVer = (node --version).Trim()
$pnpmVer = (pnpm --version).Trim()
$pyVer = (python --version 2>&1).ToString().Trim()
Write-Host "[OK] Node $nodeVer | pnpm $pnpmVer | $pyVer" -ForegroundColor Green

$dockerAvailable = Test-CommandExists "docker"
$dockerRunning = $false
if ($dockerAvailable) {
    $null = docker info 2>$null
    if ($LASTEXITCODE -eq 0) {
        $dockerRunning = $true
        Write-Host "[OK] Docker daemon is running." -ForegroundColor Green
    } else {
        Write-Host "[WARN] Docker CLI found, but Docker daemon is not running." -ForegroundColor Yellow
    }
} else {
    Write-Host "[WARN] Docker is not installed. Infrastructure startup (Postgres/Redis/MinIO) will be skipped." -ForegroundColor Yellow
}

# 2. Port Availability Check
$portsToCheck = @(80, 4000, 5173, 8000, 5432, 6379, 9000)
Write-Host "`nChecking local ports..."
foreach ($port in $portsToCheck) {
    $inUse = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    if ($inUse) {
        Write-Host "[INFO] Port $port is currently in use (may be an existing service)." -ForegroundColor Yellow
    } else {
        Write-Host "[OK] Port $port is free." -ForegroundColor DarkGray
    }
}

# 3. Create .env from .env.example ONLY if missing (never overwrite existing .env)
$envPath = Join-Path $RootDir ".env"
$envExamplePath = Join-Path $RootDir ".env.example"
if (-not (Test-Path $envPath)) {
    Write-Host "`nCreating .env from .env.example with generated random secrets..." -ForegroundColor Cyan
    $content = Get-Content -Path $envExamplePath -Raw

    function New-HexSecret($byteCount) {
        $bytes = New-Object byte[] $byteCount
        $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        $rng.GetBytes($bytes)
        return -join ($bytes | ForEach-Object { $_.ToString("x2") })
    }

    $pgPass = New-HexSecret 16
    $minioPass = New-HexSecret 16
    $jwtAccess = New-HexSecret 32
    $jwtRefresh = New-HexSecret 32
    $whKey = New-HexSecret 32
    $internalTok = New-HexSecret 24

    $content = $content -replace "change_me_postgres_password", $pgPass
    $content = $content -replace "change_me_minio_secret_key", $minioPass
    $content = $content -replace "change_me_min_32_chars_access_secret_key_dev", $jwtAccess
    $content = $content -replace "change_me_min_32_chars_refresh_secret_key_dev", $jwtRefresh
    $content = $content -replace "change_me_64_hex_webhook_encryption_key_replace_via_setup_script", $whKey
    $content = $content -replace "change_me_internal_ai_service_shared_secret", $internalTok

    Set-Content -Path $envPath -Value $content -Encoding UTF8
    Write-Host "[OK] Created .env with unique random secrets (GEMINI_API_KEY left empty for you to set)." -ForegroundColor Green
} else {
    Write-Host "`n[OK] Existing .env preserved (never overwritten)." -ForegroundColor Green
}

# 4. Install Node dependencies & generate Prisma Client
Write-Host "`nInstalling Node workspace dependencies..." -ForegroundColor Cyan
pnpm install
if ($LASTEXITCODE -ne 0) { throw "pnpm install failed." }

pnpm rebuild
pnpm --filter @documind/api db:generate
if ($LASTEXITCODE -ne 0) { throw "Prisma client generation failed." }

# 5. Build shared packages, API, and Web frontend
Write-Host "`nBuilding shared packages, backend API, and frontend..." -ForegroundColor Cyan
pnpm --filter @documind/contracts build
if ($LASTEXITCODE -ne 0) { throw "contracts build failed." }
pnpm --filter @documind/validation build
if ($LASTEXITCODE -ne 0) { throw "validation build failed." }
pnpm --filter @documind/api build
if ($LASTEXITCODE -ne 0) { throw "api build failed." }
pnpm --filter @documind/web build
if ($LASTEXITCODE -ne 0) { throw "web build failed." }

# 6. Python virtual environment & dependencies
Write-Host "`nConfiguring Python AI service virtual environment..." -ForegroundColor Cyan
$aiDir = Join-Path $RootDir "services\ai-service"
$venvPy = Join-Path $aiDir ".venv\Scripts\python.exe"
if (-not (Test-Path $venvPy)) {
    python -m venv (Join-Path $aiDir ".venv")
    if ($LASTEXITCODE -ne 0) { throw "Failed to create Python venv." }
}
& $venvPy -m pip install -e "$aiDir[dev]"
if ($LASTEXITCODE -ne 0) { throw "Python dependency installation failed." }

# 7. Docker Infrastructure & Database Migrations (if Docker daemon is running)
if ($dockerRunning) {
    Write-Host "`nStarting PostgreSQL, Redis, and MinIO via Docker Compose..." -ForegroundColor Cyan
    docker compose -f docker-compose.yml -f docker-compose.dev-infra.yml up -d postgres redis minio minio-init
    if ($LASTEXITCODE -ne 0) { throw "Docker Compose infrastructure startup failed." }

    Write-Host "Waiting for Postgres, Redis, and MinIO health checks..."
    $deadline = (Get-Date).AddSeconds(90)
    while ((Get-Date) -lt $deadline) {
        $pgReady = docker inspect --format "{{.State.Health.Status}}" documind-postgres 2>$null
        $redisReady = docker inspect --format "{{.State.Health.Status}}" documind-redis 2>$null
        $minioReady = docker inspect --format "{{.State.Health.Status}}" documind-minio 2>$null
        if ($pgReady -eq "healthy" -and $redisReady -eq "healthy" -and $minioReady -eq "healthy") {
            break
        }
        Start-Sleep -Seconds 2
    }

    node scripts/db-ready.mjs
    Write-Host "Running Prisma migrations..." -ForegroundColor Cyan
    pnpm db:migrate
    if ($LASTEXITCODE -ne 0) { throw "Database migration failed." }
    Write-Host "[OK] Infrastructure is healthy and migrations applied." -ForegroundColor Green
} else {
    Write-Host "`n[SKIPPED] Docker infrastructure & migrations (Docker not running)." -ForegroundColor Yellow
}

Write-Host "`n=== Setup Complete ===" -ForegroundColor Cyan
Write-Host "Next steps:"
Write-Host "  1. Add your GEMINI_API_KEY in .env (for live AI invoice extraction & RAG Q&A)."
Write-Host "  2. Run 'pnpm doctor' to inspect system & service readiness."
Write-Host "  3. Start dev infrastructure ('pnpm dev:infra') and run 'pnpm dev' (or 'docker compose up --build -d' for full containerized stack)."
