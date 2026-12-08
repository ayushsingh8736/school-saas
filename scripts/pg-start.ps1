# Starts the local portable PostgreSQL 16 cluster (no admin / no Windows service).
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$bin = Join-Path $root '.tools\pg16\native\bin'
$data = Join-Path $root '.pgdata'
$port = 5432

if (-not (Test-Path (Join-Path $bin 'postgres.exe'))) {
  throw "PostgreSQL binaries not found at $bin"
}
if (-not (Test-Path (Join-Path $data 'PG_VERSION'))) {
  throw "Database cluster not initialized at $data"
}

$already = (Test-NetConnection -ComputerName localhost -Port $port -WarningAction SilentlyContinue).TcpTestSucceeded
if ($already) {
  Write-Output "PostgreSQL is already running on localhost:$port"
  return
}

$stdout = Join-Path $data 'stdout.log'
$stderr = Join-Path $data 'stderr.log'
$proc = Start-Process -FilePath (Join-Path $bin 'postgres.exe') `
  -ArgumentList @('-D', $data, '-p', "$port") `
  -RedirectStandardOutput $stdout -RedirectStandardError $stderr `
  -WindowStyle Hidden -PassThru

Start-Sleep -Seconds 3
$up = (Test-NetConnection -ComputerName localhost -Port $port -WarningAction SilentlyContinue).TcpTestSucceeded
if (-not $up) { throw "PostgreSQL did not start. Check $stderr" }

Write-Output "PostgreSQL started (pid $($proc.Id)) on localhost:$port"
