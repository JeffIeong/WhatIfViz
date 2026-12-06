@echo off
setlocal
cd /d "%~dp0"
if not exist node_modules\esbuild call npm ci --no-audit --no-fund
if errorlevel 1 exit /b 1
if not defined PORT set "PORT=4178"
:probe
powershell.exe -NoProfile -Command "$url = 'http://127.0.0.1:' + $env:PORT; try { $v = Invoke-RestMethod ($url + '/api/version') -TimeoutSec 2; if ($v.app -eq 'WhatIfViz' -and $v.editor -ge 3) { exit 0 }; exit 2 } catch { $s = New-Object Net.Sockets.TcpClient; try { $s.Connect('127.0.0.1',[int]$env:PORT); exit 2 } catch { exit 1 } finally { $s.Close() } }"
if errorlevel 2 (
  set /a PORT+=1
  goto probe
)
if errorlevel 1 start "WhatIfViz Studio" /min node server.mjs
start "" http://127.0.0.1:%PORT%
endlocal
