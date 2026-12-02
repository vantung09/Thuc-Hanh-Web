@echo off
setlocal
cd /d "%~dp0"
where php.exe >nul 2>nul
if errorlevel 1 (
  for /d %%P in ("C:\laragon\bin\php\php-*") do if exist "%%P\php.exe" set "PATH=%%P;%PATH%"
)
where php.exe >nul 2>nul || (echo Can PHP 8.3 tro len, bat pdo_sqlite. & pause & exit /b 1)
if not exist vendor\autoload.php (
  call composer install --no-interaction
  if errorlevel 1 goto :failed
)
if not exist .env copy /y .env.example .env >nul
findstr /R "^APP_KEY=base64:" .env >nul || php artisan key:generate --force
if errorlevel 1 goto :failed
if not exist database\database.sqlite type nul > database\database.sqlite
php artisan migrate --force
if errorlevel 1 goto :failed
echo Mo http://127.0.0.1:8097 trong trinh duyet. Nhan Ctrl+C de dung.
php artisan serve --host=127.0.0.1 --port=8097 --tries=1
if errorlevel 1 goto :failed
exit /b 0
:failed
pause
exit /b 1
