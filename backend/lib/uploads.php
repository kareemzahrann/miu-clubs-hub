<?php
/**
 * Image uploads (post photos, club logos).
 *
 * The browser sends the picture as a data: URL inside the JSON request. The server checks that it really is
 * a JPG, PNG, WebP or GIF image (by reading its contents, not trusting its name), stores it under
 * backend/storage/uploads/ with a random name, and serves it back through GET api/media?f=<name>.
 * SVG is not accepted, because an SVG file can contain scripts.
 */
declare(strict_types=1);

const UPLOAD_TYPES = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];
const UPLOAD_MAX_BYTES = 4 * 1024 * 1024;
const MEDIA_PREFIX = 'api/media?f=';

function uploads_dir(): string
{
    $dir = __DIR__ . '/../storage/uploads';
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    return $dir;
}

/** Saves an uploaded image and returns its URL (relative, so it works from any folder). */
function store_image(string $dataUrl): string
{
    if (!preg_match('#^data:image/[a-z0-9.+-]+;base64,([A-Za-z0-9+/=\s]+)$#i', $dataUrl, $m)) {
        throw new ApiError('Choose a JPG, PNG, WebP or GIF image.');
    }
    $bytes = base64_decode(preg_replace('/\s+/', '', $m[1]), true);
    if ($bytes === false || $bytes === '') {
        throw new ApiError('That image could not be read. Try another file.');
    }
    if (strlen($bytes) > UPLOAD_MAX_BYTES) {
        throw new ApiError('Images can be up to 4 MB.');
    }
    $info = @getimagesizefromstring($bytes);
    if ($info === false || !isset(UPLOAD_TYPES[$info['mime'] ?? ''])) {
        throw new ApiError('Choose a JPG, PNG, WebP or GIF image.');
    }
    $name = bin2hex(random_bytes(12)) . '.' . UPLOAD_TYPES[$info['mime']];
    if (file_put_contents(uploads_dir() . '/' . $name, $bytes) === false) {
        throw new ApiError('The image could not be saved on the server.', 500);
    }
    return MEDIA_PREFIX . $name;
}

/** True for a URL returned by store_image() whose file still exists. */
function is_media_ref(string $v): bool
{
    if (!preg_match('#^api/media\?f=([a-f0-9]{24}\.(?:jpg|png|webp|gif))$#', $v, $m)) {
        return false;
    }
    return is_file(uploads_dir() . '/' . $m[1]);
}

/** GET api/media?f=<name>: sends an uploaded image. Only names made by store_image() are served. */
function serve_media(): never
{
    $f = (string) ($_GET['f'] ?? '');
    $path = uploads_dir() . '/' . $f;
    if (!preg_match('/^[a-f0-9]{24}\.(jpg|png|webp|gif)$/', $f, $m) || !is_file($path)) {
        http_response_code(404);
        header('Content-Type: text/plain; charset=utf-8');
        echo 'Not found';
        exit;
    }
    $types = ['jpg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp', 'gif' => 'image/gif'];
    header('Content-Type: ' . $types[$m[1]]);
    header('Content-Length: ' . filesize($path));
    header('Cache-Control: public, max-age=31536000, immutable');
    header('X-Content-Type-Options: nosniff');
    header("Content-Security-Policy: default-src 'none'");
    readfile($path);
    exit;
}

/** POST uploadImage {data}: club managers and the administrator upload a picture; returns its URL. */
function action_uploadImage(array $in)
{
    $u = require_user();
    if ($u['role'] === 'student') {
        throw new ApiError('Only club managers and the administrator can upload images.', 403);
    }
    return store_image((string) ($in['data'] ?? ''));
}
