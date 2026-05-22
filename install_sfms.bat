@echo off
title LHCMS Liberia Installer
echo ========================================
echo LHCMS - Liberia Hospital & Clinic System
echo Version 1.0
echo ========================================
echo.
echo Installing dependencies...
echo.

:: Check if Node.js is installed
node --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Node.js not found!
    echo Please install Node.js v18 or higher from https://nodejs.org/
    pause
    exit /b 1
)

:: Install dependencies
echo Installing npm packages...
call npm install

:: Initialize database
echo Initializing database...
call npm run init-db

:: Build React app
echo Building React application...
call npm run build

:: Create desktop shortcut
echo Creating desktop shortcut...
powershell -Command "$WS = New-Object -ComObject WScript.Shell; $SC = $WS.CreateShortcut('%USERPROFILE%\Desktop\LHCMS.lnk'); $SC.TargetPath = '%CD%\node_modules\electron\dist\electron.exe'; $SC.Arguments = '%CD%'; $SC.WorkingDirectory = '%CD%'; $SC.Save()"

echo.
echo ========================================
echo INSTALLATION COMPLETE!
echo ========================================
echo.
echo Double-click LHCMS on your Desktop to start.
echo Default login:
echo   Username: admin
echo   Password: Admin2024
echo.
echo IMPORTANT: Change password on first login!
echo.
pause