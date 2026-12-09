@echo off
setlocal
cd /d "%~dp0"
echo Starting LaTeX Editor at http://localhost:8000
where py >nul 2>nul
if not errorlevel 1 (
  py -m http.server 8000 --bind 127.0.0.1
) else (
  python -m http.server 8000 --bind 127.0.0.1
)
