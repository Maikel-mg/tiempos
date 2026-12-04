# Servidores del importador en segundo plano (sin ventanas).
# Uso: pwsh -File scripts\servers.ps1 start|stop|status|restart
param([ValidateSet('start', 'stop', 'status', 'restart')][string]$Action = 'status')

$root   = Split-Path -Parent $PSScriptRoot
$logs   = Join-Path $root 'logs'
$pidDir = Join-Path $logs '.pids'
$ports  = @{ backend = 3001; frontend = 5173 }
$names  = @('backend', 'frontend')

function Test-Up($name) {
    [bool](Get-NetTCPConnection -LocalPort $ports[$name] -State Listen -ErrorAction SilentlyContinue)
}

function Start-Server($name, $npmArgs) {
    if (Test-Up $name) { Write-Host "$name ya esta arriba (puerto $($ports[$name]))"; return }
    New-Item -ItemType Directory -Force -Path $logs, $pidDir | Out-Null
    # cmd /c para tener un unico log con stdout+stderr, y un pid raiz que mata todo el arbol
    $proc = Start-Process cmd -ArgumentList '/c', "npm $npmArgs > `"$logs\$name.log`" 2>&1" `
        -WorkingDirectory $root -WindowStyle Hidden -PassThru
    Set-Content (Join-Path $pidDir "$name.pid") $proc.Id
    Write-Host "$name arrancado (pid $($proc.Id), log logs\$name.log)"
    # shortcut: sin espera de readiness; si el panel web tarda, recarga el navegador
}

function Stop-Server($name, $npmScript) {
    $file = Join-Path $pidDir "$name.pid"
    if (Test-Path $file) {
        & taskkill /PID (Get-Content $file) /T /F *>$null
        Remove-Item $file -Force
    }
    # restos (arrancados a mano, o pid perdido): el npm/cmd que lanza el script y quien escuche el puerto
    $listeners = @(Get-NetTCPConnection -LocalPort $ports[$name] -State Listen -ErrorAction SilentlyContinue |
        Select-Object -ExpandProperty OwningProcess -Unique)
    Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -like "*npm $npmScript*" -or $listeners -contains $_.ProcessId } |
        ForEach-Object { & taskkill /PID $_.ProcessId /T /F *>$null }
    Write-Host "$name parado"
}

function Write-Status {
    foreach ($name in $names) {
        $up = if (Test-Up $name) { 'arriba' } else { 'parado' }
        '{0,-9} {1,-7} puerto {2}' -f $name, $up, $ports[$name]
    }
}

switch ($Action) {
    'start' { Start-Server backend 'run dev-backend'; Start-Server frontend 'run web' }
    'stop' { Stop-Server backend 'run dev-backend'; Stop-Server frontend 'run web' }
    'restart' { Stop-Server backend 'run dev-backend'; Stop-Server frontend 'run web'; Start-Sleep -Seconds 1; Start-Server backend 'run dev-backend'; Start-Server frontend 'run web' }
    'status' { Write-Status }
}
