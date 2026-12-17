@echo off
setlocal
title MIU Clubs Hub
rem ===== MIU Clubs Hub: one-click start (XAMPP + PHP server) =====
set "XAMPP=C:\xampp"
set "HERE=%~dp0"
set "APP=%HERE%miu-clubs-hub"
rem Bump VERSION when a new miu-clubs-hub-ready.zip is delivered: the project is updated and the demo data reloaded.
set "VERSION=2026-12-17-fixes2"

echo.
echo  MIU Clubs Hub - starting...
echo.

if not exist "%XAMPP%\php\php.exe" (
  echo  [!] XAMPP was not found in C:\xampp.
  echo      Install XAMPP from https://www.apachefriends.org and run this file again.
  echo      If XAMPP is in another folder, edit the line "set XAMPP=..." at the top of this file.
  goto :fail
)
where node >nul 2>nul
if errorlevel 1 (
  echo  [!] Node.js is not installed. Install the LTS version from https://nodejs.org,
  echo      restart your computer, then run this file again.
  goto :fail
)

set "INSTALLED="
if exist "%APP%\.installed-version" set /p INSTALLED=<"%APP%\.installed-version"
set "RESEED="
if not exist "%APP%\package.json" (
  echo  [1/7] Unpacking the project...
  powershell -NoProfile -Command "Expand-Archive -Force -LiteralPath '%HERE%miu-clubs-hub-ready.zip' -DestinationPath '%HERE%'"
  if not exist "%APP%\package.json" ( echo  [!] Could not unpack miu-clubs-hub-ready.zip & goto :fail )
  set "RESEED=1"
) else if not "%INSTALLED%"=="%VERSION%" (
  echo  [1/7] Updating the project to the latest version...
  powershell -NoProfile -Command "Expand-Archive -Force -LiteralPath '%HERE%miu-clubs-hub-ready.zip' -DestinationPath '%HERE%'"
  if errorlevel 1 ( echo  [!] Could not unpack miu-clubs-hub-ready.zip & goto :fail )
  set "RESEED=1"
) else (
  echo  [1/7] Project is up to date.
)
cd /d "%APP%"

"%XAMPP%\mysql\bin\mysqladmin.exe" -u root ping >nul 2>nul
if errorlevel 1 (
  echo  [2/7] Starting MySQL...
  start "XAMPP MySQL - keep open" /min "%XAMPP%\mysql\bin\mysqld.exe" --defaults-file="%XAMPP%\mysql\bin\my.ini" --standalone
  for /l %%i in (1,1,30) do (
    "%XAMPP%\mysql\bin\mysqladmin.exe" -u root ping >nul 2>nul && goto :mysql_ok
    timeout /t 1 /nobreak >nul
  )
  echo  [!] MySQL did not start. Open the XAMPP Control Panel, click Start next to MySQL, then run this file again.
  goto :fail
) else (
  echo  [2/7] MySQL is already running.
)
:mysql_ok

"%XAMPP%\mysql\bin\mysql.exe" -u root -e "SELECT 1 FROM miu_clubs_hub.users LIMIT 1" >nul 2>nul
if errorlevel 1 (
  echo  [3/7] Creating the database and loading the demo data...
  "%XAMPP%\mysql\bin\mysql.exe" -u root < backend\database\schema.sql
  if errorlevel 1 ( echo  [!] Could not create the database. & goto :fail )
  "%XAMPP%\php\php.exe" backend\database\seed.php
  if errorlevel 1 ( echo  [!] Could not load the demo data. & goto :fail )
) else if defined RESEED (
  echo  [3/7] Reloading the demo data for the new version ^(signed-up accounts are kept^)...
  "%XAMPP%\php\php.exe" backend\database\seed.php
  if errorlevel 1 ( echo  [!] Could not load the demo data. & goto :fail )
) else (
  echo  [3/7] Database already set up.
)
> "%APP%\.installed-version" echo %VERSION%

if not exist "node_modules" (
  echo  [4/7] Installing libraries ^(first time only, 1-2 minutes^)...
  call npm install --no-audit --no-fund
  if errorlevel 1 ( echo  [!] npm install failed. Check your internet connection. & goto :fail )
) else (
  echo  [4/7] Libraries already installed.
)

if not exist "dist\index.html" (
  echo  [5/7] Building the website...
  call npm run build
  if errorlevel 1 ( echo  [!] The build failed. & goto :fail )
) else (
  echo  [5/7] Website already built.
)

echo  [6/7] E-mail
"%XAMPP%\php\php.exe" backend\tools\setup-mail.php
"%XAMPP%\php\php.exe" backend\tools\setup-mail.php --status

echo  [7/7] Running at http://localhost:8000  ^(close this window to stop^)
echo.
echo  Demo password for all accounts: Demo@1234
echo    Student:        laila2404517@miuegypt.edu.eg
echo    Club Manager:   acpc@miuegypt.edu.eg
echo    Administrator:  student.activities@miuegypt.edu.eg
echo  New students sign up with their own e-mail, e.g. kareem2401469@miuegypt.edu.eg
echo.
start "" http://localhost:8000
"%XAMPP%\php\php.exe" -S localhost:8000 backend/server.php
goto :eof

:fail
echo.
pause
exit /b 1
