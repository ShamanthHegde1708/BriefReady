@echo off
setlocal
title BriefReady

set "APP_DIR=%~dp0"
if not exist "%APP_DIR%package.json" (
  if exist "%~dp0BriefReady\package.json" (
    set "APP_DIR=%~dp0BriefReady\"
  ) else (
    echo [BriefReady] Could not find package.json next to this script.
    pause
    exit /b 1
  )
)

cd /d "%APP_DIR%"

where node >nul 2>&1
if errorlevel 1 (
  echo [BriefReady] Node.js was not found in PATH. Please install Node.js LTS from https://nodejs.org/
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo [BriefReady] npm was not found in PATH.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [BriefReady] Installing dependencies for the first time...
  call npm install
  if errorlevel 1 (
    echo [BriefReady] npm install failed.
    pause
    exit /b 1
  )
)

echo.
echo   BriefReady is starting...
echo   Web UI: http://127.0.0.1:5173
echo   API:    http://127.0.0.1:8787
echo   Press Ctrl+C to stop.
echo.

rem Open browser shortly after servers start
start "" /b cmd /c "timeout /t 3 /nobreak >nul && start http://127.0.0.1:5173"

call npm run dev
if errorlevel 1 (
  echo.
  echo [BriefReady] Stopped with an error.
  pause
)
