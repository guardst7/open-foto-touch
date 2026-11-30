@echo off
setlocal
set "INSTALLED_UNINSTALL=%LOCALAPPDATA%\Programs\Open Foto Touch\uninstall.ps1"
if exist "%INSTALLED_UNINSTALL%" (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%INSTALLED_UNINSTALL%"
) else (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0uninstall.ps1"
)
if errorlevel 1 (
  echo.
  echo Uninstallation failed. See the PowerShell error above.
  pause
  exit /b 1
)
echo.
pause
