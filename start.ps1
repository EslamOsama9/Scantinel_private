<#
.SYNOPSIS
Starts the whole project with one command: .NET API and React dev server.

SQL Server is the local SQLEXPRESS instance; the API creates its own GradProjectFirstSemester database.

.EXAMPLE
.\start.ps1
#>

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$runtime = Join-Path $root '.runtime'
$logs = Join-Path $runtime 'logs'
New-Item -ItemType Directory -Force -Path $logs | Out-Null

# Safe to run twice: clear any previous API / frontend processes first.
foreach ($port in 5174, 5081) {
    Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty OwningProcess -Unique |
        ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }
}

function Write-Step($message) { Write-Host "`n==> $message" -ForegroundColor Cyan }

function Wait-ForUrl([string]$url, [int]$timeoutSeconds = 90) {
    $deadline = (Get-Date).AddSeconds($timeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $response = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop
            if ($response.StatusCode -lt 500) { return $true }
        } catch { }
        Start-Sleep -Seconds 2
    }
    return $false
}

# --- 1. SQL Server (local SQLEXPRESS) ----------------------------------------
$sql = Get-Service -Name 'MSSQL$SQLEXPRESS' -ErrorAction SilentlyContinue
if ($sql -and $sql.Status -ne 'Running') {
    Write-Step 'Starting SQL Server (SQLEXPRESS)...'
    try { Start-Service -Name 'MSSQL$SQLEXPRESS' -ErrorAction Stop }
    catch { throw 'SQL Server (SQLEXPRESS) is stopped and could not be started (needs admin). Start the "SQL Server (SQLEXPRESS)" service, then run this again.' }
}

# --- 2. API ------------------------------------------------------------------------
Write-Step 'Building the API...'
dotnet build (Join-Path $root 'back/src/ScannerApi/ScannerApi.csproj') --nologo -v:q
if ($LASTEXITCODE -ne 0) { throw 'API build failed.' }

$apiDll = Join-Path $root 'back/src/ScannerApi/bin/Debug/net10.0/ScannerApi.dll'
# The API process inherits this; Development loads the SMTP settings from user secrets.
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$apiArgs = '"{0}"' -f $apiDll
$apiProc = Start-Process -FilePath (Get-Command dotnet).Source `
    -ArgumentList @($apiArgs, '--urls=http://localhost:5081') `
    -WorkingDirectory (Split-Path $apiDll -Parent) `
    -RedirectStandardOutput (Join-Path $logs 'api.out.log') `
    -RedirectStandardError (Join-Path $logs 'api.err.log') `
    -WindowStyle Hidden -PassThru
$apiProc.Id | Set-Content (Join-Path $runtime 'api.pid')

$apiReady = $false
$deadline = (Get-Date).AddSeconds(90)
while ((Get-Date) -lt $deadline) {
    if ($apiProc.HasExited) { break }
    if (Wait-ForUrl 'http://localhost:5081/openapi/v1.json' 2) { $apiReady = $true; break }
}
if (-not $apiReady) {
    Write-Host "`nLast lines of the API logs:" -ForegroundColor Red
    foreach ($log in 'api.err.log', 'api.out.log') {
        $path = Join-Path $logs $log
        if (Test-Path $path) { Get-Content $path -Tail 25 | Write-Host }
    }
    throw 'API did not start. Full logs: .runtime/logs/api.err.log and api.out.log'
}
Write-Host "API ready on http://localhost:5081" -ForegroundColor Green

# --- 3. Frontend -------------------------------------------------------------------
Write-Step 'Starting the React dev server...'
$nodeDir = Split-Path (Get-Command node).Source -Parent
$npmCmd = Join-Path $nodeDir 'npm.cmd'
if (-not (Test-Path $npmCmd)) { throw "npm.cmd not found at $npmCmd" }

$webProc = Start-Process -FilePath $npmCmd `
    -ArgumentList @('run', 'dev', '--', '--host', '127.0.0.1') `
    -WorkingDirectory (Join-Path $root 'front') `
    -RedirectStandardOutput (Join-Path $logs 'web.out.log') `
    -RedirectStandardError (Join-Path $logs 'web.err.log') `
    -WindowStyle Hidden -PassThru
$webProc.Id | Set-Content (Join-Path $runtime 'web.pid')

if (-not (Wait-ForUrl 'http://127.0.0.1:5174/' 90)) {
    throw 'Frontend did not start. Check .runtime/logs/web.err.log'
}
Write-Host 'Frontend ready on http://localhost:5174' -ForegroundColor Green

Write-Host @"

All services are running:

  Dashboard   http://localhost:5174
  API         http://localhost:5081  (API docs: /scalar/v1)
  Database    localhost\SQLEXPRESS, GradProjectFirstSemester

Logs: $logs
Stop everything with:  .\stop.ps1
"@ -ForegroundColor Yellow
