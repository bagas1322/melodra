@echo off
cd /d "%~dp0"
echo Menyalakan backend Melodra dan Cloudflare Tunnel di background...
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-background.ps1"
if exist "%~dp0tunnel-url.txt" (
  echo.
  echo URL Tunnel terbaru (sudah disalin ke clipboard):
  type "%~dp0tunnel-url.txt"
  echo.
)
echo Jendela ini boleh ditutup, backend tetap berjalan di background.
timeout /t 5 >nul
