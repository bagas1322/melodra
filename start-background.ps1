$ErrorActionPreference = "SilentlyContinue"

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$BackendDir = Join-Path $Root "backend"
$LogDir = Join-Path $Root "logs"
$UrlFile = Join-Path $Root "tunnel-url.txt"

New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

# 1. Start FastAPI backend on port 8000 if not already listening
$BackendListening = Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue
if (-not $BackendListening) {
    $BackendOut = Join-Path $LogDir "backend.out.log"
    $BackendErr = Join-Path $LogDir "backend.err.log"
    Start-Process -FilePath "python" `
        -ArgumentList "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8000" `
        -WorkingDirectory $BackendDir `
        -WindowStyle Hidden `
        -RedirectStandardOutput $BackendOut `
        -RedirectStandardError $BackendErr | Out-Null
    Start-Sleep -Seconds 2
}

# 2. Start Cloudflare Quick Tunnel if not already running
$CloudflaredExe = (Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $CloudflaredExe) {
    $FallbackPath = "C:\Program Files (x86)\cloudflared\cloudflared.exe"
    if (Test-Path $FallbackPath) {
        $CloudflaredExe = $FallbackPath
    }
}

$ExistingTunnel = Get-Process -Name "cloudflared" -ErrorAction SilentlyContinue
$TunnelLog = Join-Path $LogDir "cloudflared.log"

if (-not $ExistingTunnel -and $CloudflaredExe) {
    Remove-Item $TunnelLog -Force -ErrorAction SilentlyContinue
    Start-Process -FilePath $CloudflaredExe `
        -ArgumentList "tunnel", "--url", "http://127.0.0.1:8000", "--no-autoupdate" `
        -WorkingDirectory $Root `
        -WindowStyle Hidden `
        -RedirectStandardError $TunnelLog | Out-Null

    # Wait up to 20s for the trycloudflare.com URL to appear
    $FoundUrl = $null
    for ($i = 0; $i -lt 40; $i++) {
        Start-Sleep -Milliseconds 500
        if (Test-Path $TunnelLog) {
            $Match = Select-String -Path $TunnelLog -Pattern "https://[a-z0-9-]+\.trycloudflare\.com" -AllMatches | Select-Object -Last 1
            if ($Match -and $Match.Matches.Count -gt 0) {
                $FoundUrl = $Match.Matches[0].Value
                break
            }
        }
    }

    if ($FoundUrl) {
        Set-Content -Path $UrlFile -Value $FoundUrl -Encoding UTF8
        try { Set-Clipboard -Value $FoundUrl } catch {}
    }
}
elseif ($ExistingTunnel -and (Test-Path $TunnelLog)) {
    $Match = Select-String -Path $TunnelLog -Pattern "https://[a-z0-9-]+\.trycloudflare\.com" -AllMatches | Select-Object -Last 1
    if ($Match -and $Match.Matches.Count -gt 0) {
        Set-Content -Path $UrlFile -Value $Match.Matches[0].Value -Encoding UTF8
    }
}
