@echo off
setlocal
cd /d "%~dp0" || exit /b 1
"%~dp0Maintenance.exe" --check
set "result=%errorlevel%"
if not "%result%"=="0" echo STOP. Do not install. Check the label, USB cable and extracted files.
pause
exit /b %result%
