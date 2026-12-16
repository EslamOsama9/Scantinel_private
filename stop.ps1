<#
.SYNOPSIS
Stops everything started by start.ps1: the React dev server and the API.
#>

$ErrorActionPreference = 'SilentlyContinue'
$root = $PSScriptRoot
$runtime = Join-Path $root '.runtime'

foreach ($name in 'api', 'web') {
    $pidFile = Join-Path $runtime "$name.pid"
    if (Test-Path $pidFile) {
        $procId = (Get-Content $pidFile | Select-Object -First 1)
        if ($procId) {
            Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
            Write-Host "stopped $name process $procId"
        }
        Remove-Item $pidFile -Force
    }
}

# Also clear port owners in case npm/dotnet left a child process behind.
foreach ($port in 5174, 5081) {
    Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty OwningProcess -Unique |
        ForEach-Object {
            Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue
            Write-Host "stopped port $port owner $_"
        }
}

Start-Sleep -Milliseconds 800
$left = Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
    Where-Object { $_.LocalPort -in 5081, 5174 }
if ($left) {
    Write-Host 'Still listening:' -ForegroundColor Yellow
    $left | Select-Object LocalPort, OwningProcess | Format-Table -AutoSize
} else {
    Write-Host 'OK: ports 5174 and 5081 are free.' -ForegroundColor Green
}
