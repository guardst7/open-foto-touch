@echo off
setlocal
set "APP=%LOCALAPPDATA%\Programs\Open Foto Touch\index.html"
if not exist "%APP%" (
  echo Open Foto Touch is not installed for this Windows user.
  echo Run install.cmd first.
  pause
  exit /b 1
)
start "Open Foto Touch" "%APP%"
