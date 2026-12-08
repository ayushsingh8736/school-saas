# Stops the local portable PostgreSQL 16 cluster.
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$bin = Join-Path $root '.tools\pg16\native\bin'
$data = Join-Path $root '.pgdata'

if (-not (Test-Path (Join-Path $data 'PG_VERSION'))) {
  Write-Output "No database cluster found at $data"
  return
}

& (Join-Path $bin 'pg_ctl.exe') -D $data -m fast stop
Write-Output "PostgreSQL stopped."
