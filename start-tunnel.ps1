# Start FastAPI backend (if not already running on port 8000) and expose via Cloudflare Quick Tunnel.
$ErrorActionPreference = "Stop"

$backendDir = Join-Path $PSScriptRoot "backend"
$healthUrl = "http://127.0.0.1:8000/health"

$backendUp = $false
try {
    $resp = Invoke-WebRequest -Uri $healthUrl -TimeoutSec 2 -UseBasicParsing
    if ($resp.StatusCode -eq 200) { $backendUp = $true }
} catch {
    $backendUp = $false
}

if (-not $backendUp) {
    Write-Host "Starting Melodra FastAPI backend on port 8000..." -ForegroundColor Cyan
    Start-Process -FilePath "python" -ArgumentList "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8000" -WorkingDirectory $backendDir -WindowStyle Minimized
    Start-Sleep -Seconds 3
} else {
    Write-Host "Melodra FastAPI backend is already running on port 8000." -ForegroundColor Green
}

$cf = Get-Command cloudflared -ErrorAction SilentlyContinue
if (-not $cf) {
    Write-Host "cloudflared not found. Install it with:" -ForegroundColor Yellow
    Write-Host "  winget install Cloudflare.cloudflared" -ForegroundColor White
    exit 1
}

Write-Host ""
Write-Host "Opening Cloudflare Quick Tunnel..." -ForegroundColor Cyan
Write-Host "Copy the https://*.trycloudflare.com URL below and paste it into Vercel -> VITE_API_BASE" -ForegroundColor Green
Write-Host ""
& cloudflared tunnel --url http://127.0.0.1:8000
