@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Pehle Node.js install karein: https://nodejs.org
  pause
  exit /b 1
)
if not exist .setup-done (
  node setup.mjs
  if errorlevel 1 (
    echo.
    echo Setup poora nahi hua. Upar wale error ka photo bhejein.
    pause
    exit /b 1
  )
)
start "" http://localhost:4000
call npm start
pause
