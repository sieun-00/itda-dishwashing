@echo off
cd /d "%~dp0"
rem Use Python (py launcher) if installed, otherwise the built-in PowerShell server
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 serve.py
  goto :eof
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
