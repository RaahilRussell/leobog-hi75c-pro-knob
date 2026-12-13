@echo off
setlocal
cd /d "%~dp0"
echo Hi75C Pro
if exist "Maintenance.exe" echo Before setup, run Check-Compatibility.cmd first. Stop if any check fails.
echo 1. Open lights (already patched)
echo 2. Prepare tools and open setup (backup, install or revert)
echo 3. Open backups
echo 4. Exit
choice /c 1234 /n /m "Choose 1-4: "
if errorlevel 4 exit /b
if errorlevel 3 (
  if exist "%USERPROFILE%\Hi75C-backups\" (
    start "" "%USERPROFILE%\Hi75C-backups"
  ) else (
    echo No backups found yet.
    pause
  )
  exit /b
)
if errorlevel 2 goto setup
if errorlevel 1 start "" "%~dp0Hi75C.exe"
exit /b
:setup
if exist "Maintenance.exe" (
  call Setup.cmd
  exit /b
)
py -3 -V >nul 2>&1
if errorlevel 1 goto python
py -3 prepare.py
goto done
:python
python -V >nul 2>&1
if errorlevel 1 (
  echo Install Python 3 for Windows, then reopen Start.cmd.
  start "" "https://www.python.org/downloads/windows/"
  pause
  exit /b
)
python prepare.py
:done
pause
