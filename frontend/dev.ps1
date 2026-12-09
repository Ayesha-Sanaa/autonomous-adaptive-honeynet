# Run from the frontend folder:  powershell -ExecutionPolicy Bypass -File .\dev.ps1
# Frees the ports, keeps the API bridge alive (auto-reconnects), starts the frontend on 3002.

function Free-Port($port) {
  Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
    ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
}

Free-Port 3101
Free-Port 3002
Start-Sleep -Seconds 1

$bridge = 'while ($true) { kubectl port-forward -n honeynet svc/api 3101:3001; Start-Sleep -Seconds 3 }'
Start-Process powershell -ArgumentList '-NoExit', '-Command', $bridge

Start-Sleep -Seconds 4
$env:HONEYNET_API_URL = 'http://localhost:3101'
npm run dev -- -p 3002
