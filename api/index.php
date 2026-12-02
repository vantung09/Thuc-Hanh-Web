<?php

declare(strict_types=1);

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

$tmpRoot = rtrim(sys_get_temp_dir(), '/\\').DIRECTORY_SEPARATOR.'lua-atelier';

$forceEnv = static function (string $key, string $value): void {
    putenv("{$key}={$value}");
    $_ENV[$key] = $value;
    $_SERVER[$key] = $value;
};

$setDefaultEnv = static function (string $key, string $value) use ($forceEnv): void {
    if (getenv($key) === false || getenv($key) === '') {
        $forceEnv($key, $value);
    }
};

$fallbackKey = 'base64:'.base64_encode(hash('sha256', (string) (getenv('VERCEL_PROJECT_ID') ?: 'lua-atelier-vercel-v1'), true));

$setDefaultEnv('APP_NAME', 'Lua Atelier');
$setDefaultEnv('APP_ENV', 'production');
$setDefaultEnv('APP_DEBUG', 'false');
$setDefaultEnv('APP_KEY', $fallbackKey);
$forceEnv('APP_CONFIG_CACHE', $tmpRoot.DIRECTORY_SEPARATOR.'config.php');
$forceEnv('APP_EVENTS_CACHE', $tmpRoot.DIRECTORY_SEPARATOR.'events.php');
$forceEnv('APP_PACKAGES_CACHE', $tmpRoot.DIRECTORY_SEPARATOR.'packages.php');
$forceEnv('APP_ROUTES_CACHE', $tmpRoot.DIRECTORY_SEPARATOR.'routes.php');
$forceEnv('APP_SERVICES_CACHE', $tmpRoot.DIRECTORY_SEPARATOR.'services.php');
$forceEnv('VIEW_COMPILED_PATH', $tmpRoot.DIRECTORY_SEPARATOR.'storage'.DIRECTORY_SEPARATOR.'framework'.DIRECTORY_SEPARATOR.'views');
$setDefaultEnv('CACHE_STORE', 'array');
$setDefaultEnv('SESSION_DRIVER', 'cookie');
$setDefaultEnv('LOG_CHANNEL', 'stderr');
$setDefaultEnv('DB_CONNECTION', 'sqlite');
$setDefaultEnv('DB_DATABASE', $tmpRoot.DIRECTORY_SEPARATOR.'database.sqlite');
$forceEnv('LUA_STORAGE_PATH', $tmpRoot.DIRECTORY_SEPARATOR.'storage');
$forceEnv('VERCEL_AUTO_MIGRATE', '1');

foreach ([
    $tmpRoot.DIRECTORY_SEPARATOR.'storage'.DIRECTORY_SEPARATOR.'app',
    $tmpRoot.DIRECTORY_SEPARATOR.'storage'.DIRECTORY_SEPARATOR.'framework'.DIRECTORY_SEPARATOR.'cache'.DIRECTORY_SEPARATOR.'data',
    $tmpRoot.DIRECTORY_SEPARATOR.'storage'.DIRECTORY_SEPARATOR.'framework'.DIRECTORY_SEPARATOR.'sessions',
    $tmpRoot.DIRECTORY_SEPARATOR.'storage'.DIRECTORY_SEPARATOR.'framework'.DIRECTORY_SEPARATOR.'views',
    $tmpRoot.DIRECTORY_SEPARATOR.'storage'.DIRECTORY_SEPARATOR.'logs',
] as $dir) {
    if (! is_dir($dir)) {
        mkdir($dir, 0777, true);
    }
}

$dbPath = (string) getenv('DB_DATABASE');
if (getenv('DB_CONNECTION') === 'sqlite' && ! file_exists($dbPath)) {
    touch($dbPath);
}

$_SERVER['SCRIPT_NAME'] = '/index.php';
$_SERVER['SCRIPT_FILENAME'] = __DIR__.'/../public/index.php';
$_SERVER['PHP_SELF'] = '/index.php';

require __DIR__.'/../vendor/autoload.php';

/** @var Application $app */
$app = require_once __DIR__.'/../bootstrap/app.php';

$app->handleRequest(Request::capture());
