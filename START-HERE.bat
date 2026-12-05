@echo off
title EstateHub launcher
cd /d "%~dp0"

echo ===============================================
echo   EstateHub - first run installs everything.
echo   It can take 5-10 minutes. Please wait...
echo ===============================================

if not exist backend\node_modules (
  pushd backend
  call npm install
  popd
)
if not exist frontend\node_modules (
  pushd frontend
  call npm install --legacy-peer-deps
  popd
)

start "EstateHub API (do not close)" cmd /k "cd /d %~dp0backend && npm run demo"
start "EstateHub Website (do not close)" cmd /k "cd /d %~dp0frontend && npm start"

echo.
echo Two windows opened. Wait until the website window says "Local: http://localhost:4200"
echo then open  http://localhost:4200  in your browser.
echo Login:  admin@estatehub.com / agent@estatehub.com / buyer@estatehub.com   password: Password123
pause
