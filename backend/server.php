<?php
/**
 * Router for PHP's built-in web server. From the project folder run:
 *
 *   php -S localhost:8000 backend/server.php
 *
 * /api/*  -> the PHP API
 * else    -> the built React app in dist/ (run `npm run build` first)
 *
 * During development, `npm run dev` serves the React app on :5173 and forwards /api here.
 */
declare(strict_types=1);

$path = urldecode(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');

if (preg_match('#(^|/)api(/|$)#', $path)) {
    require __DIR__ . '/api/index.php';
    return true;
}

$dist = realpath(__DIR__ . '/../dist');
if ($dist === false) {
    header('Content-Type: text/plain; charset=utf-8');
    echo "The API is running at /api.\nBuild the React app with `npm run build` (or use `npm run dev` on port 5173).";
    return true;
}

$file = realpath($dist . $path);
if ($file !== false && is_file($file) && str_starts_with($file, $dist)) {
    $types = ['js' => 'text/javascript', 'css' => 'text/css', 'svg' => 'image/svg+xml', 'png' => 'image/png', 'jpg' => 'image/jpeg',
        'jpeg' => 'image/jpeg', 'webp' => 'image/webp', 'ico' => 'image/x-icon', 'json' => 'application/json', 'woff2' => 'font/woff2', 'html' => 'text/html'];
    $ext = strtolower(pathinfo($file, PATHINFO_EXTENSION));
    if ($ext === 'php') {
        http_response_code(404);
        return true;
    }
    header('Content-Type: ' . ($types[$ext] ?? 'application/octet-stream'));
    readfile($file);
    return true;
}

// The app uses hash routes, so everything else is the app shell.
header('Content-Type: text/html; charset=utf-8');
readfile($dist . '/index.html');
return true;
