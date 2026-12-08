# Starts PostgreSQL, the API and the frontend in the background (Windows, no Docker).
# Logs: backend/.logs and frontend/.logs
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot

& (Join-Path $PSScriptRoot 'pg-start.ps1')

function Start-Background($name, $file, $argsList, $workdir, $logDir) {
  New-Item -ItemType Directory -Force -Path $logDir | Out-Null
  $out = Join-Path $logDir "$name.out.log"
  $err = Join-Path $logDir "$name.err.log"
  $proc = Start-Process -FilePath $file -ArgumentList $argsList -WorkingDirectory $workdir `
    -RedirectStandardOutput $out -RedirectStandardError $err -WindowStyle Hidden -PassThru
  Write-Output "$name started (pid $($proc.Id)); logs: $out"
}

$apiPort = (Test-NetConnection -ComputerName localhost -Port 4000 -WarningAction SilentlyContinue).TcpTestSucceeded
if (-not $apiPort) {
  Start-Background 'api' 'node' @('src/server.js') (Join-Path $root 'backend') (Join-Path $root 'backend\.logs')
} else {
  Write-Output 'API already running on localhost:4000'
}

$webPort = (Test-NetConnection -ComputerName localhost -Port 5173 -WarningAction SilentlyContinue).TcpTestSucceeded
if (-not $webPort) {
  Start-Background 'web' 'node' @('node_modules/vite/bin/vite.js', '--port', '5173', '--strictPort') `
    (Join-Path $root 'frontend') (Join-Path $root 'frontend\.logs')
} else {
  Write-Output 'Frontend already running on localhost:5173'
}

Write-Output ''
Write-Output 'Frontend: http://localhost:5173'
Write-Output 'Backend : http://localhost:4000/api/v1/health'
Write-Output 'Database: postgresql://localhost:5432/school_saas'
