@echo off
echo Installing dependencies...
npm install
if %ERRORLEVEL% NEQ 0 exit /b %ERRORLEVEL%
echo Done.
