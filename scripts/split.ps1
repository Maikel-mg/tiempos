# Arranca frontend y backend en dos paneles de herdr-app
$projectDir = Split-Path -Parent $PSScriptRoot

$herdr = Join-Path $env:LOCALAPPDATA "Programs\herdr-app\herdr-app.exe"
if (-not (Test-Path $herdr)) { $herdr = "herdr-app" }

# 1. Frontend en un panel nuevo a la derecha (se queda visible y vivo).
# herdr-app es una GUI: PowerShell no espera ni rellena $LASTEXITCODE, así que no hay
# chequeo de error posible; si falla, el JSON del error se ve en la consola.
& $herdr do terminal.open --place right --folder $projectDir --argv '["npm","run","web"]'

# 2. Renombrar la pestaña actual (la que tiene los dos paneles)
& $herdr do tab.rename --name SERVERS

# 3. Backend en este panel
Set-Location $projectDir
npm run dev-backend
