$ErrorActionPreference = "SilentlyContinue"

# Stop Cloudflare Tunnel
Get-Process -Name "cloudflared" -ErrorAction SilentlyContinue | Stop-Process -Force

# Stop FastAPI backend listening on port 8000
$Conns = Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue
foreach ($Conn in $Conns) {
    Stop-Process -Id $Conn.OwningProcess -Force -ErrorAction SilentlyContinue
}

Write-Host "Melodra backend & Cloudflare Tunnel sudah dimatikan." -ForegroundColor Yellow
