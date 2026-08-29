@echo off
if not exist .env (
  copy .env.example .env
  echo Created .env. Please edit SQL Server credentials, then run this script again.
  exit /b 0
)
if not exist node_modules (
  call npm install
  if %ERRORLEVEL% NEQ 0 exit /b %ERRORLEVEL%
)
call npm run build
if %ERRORLEVEL% NEQ 0 exit /b %ERRORLEVEL%
call npm start
