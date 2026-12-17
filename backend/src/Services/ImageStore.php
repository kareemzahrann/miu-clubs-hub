<?php
/**
 * Uploaded pictures: post photos and club logos.
 *
 * Checks a picture by its contents (JPG, PNG, WebP, GIF; no SVG), stores it under a random name and serves it back.
 */
declare(strict_types=1);

final class ImageStore
{
    public const TYPES = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];

    public const MAX_BYTES = 4 * 1024 * 1024;

    public const PREFIX = 'api/media?f=';

    private static function dir(): string
    {
        $dir = __DIR__ . '/../../storage/uploads';
        if (!is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }
        return $dir;
    }

    /** Saves an uploaded image and returns its URL (relative, so it works from any folder). */
    public static function store(string $dataUrl): string
    {
        if (!preg_match('#^data:image/[a-z0-9.+-]+;base64,([A-Za-z0-9+/=\s]+)$#i', $dataUrl, $m)) {
            throw new ApiError('Choose a JPG, PNG, WebP or GIF image.');
        }
        $bytes = base64_decode(preg_replace('/\s+/', '', $m[1]), true);
        if ($bytes === false || $bytes === '') {
            throw new ApiError('That image could not be read. Try another file.');
        }
        if (strlen($bytes) > self::MAX_BYTES) {
            throw new ApiError('Images can be up to 4 MB.');
        }
        $info = @getimagesizefromstring($bytes);
        if ($info === false || !isset(self::TYPES[$info['mime'] ?? ''])) {
            throw new ApiError('Choose a JPG, PNG, WebP or GIF image.');
        }
        $name = bin2hex(random_bytes(12)) . '.' . self::TYPES[$info['mime']];
        if (file_put_contents(self::dir() . '/' . $name, $bytes) === false) {
            throw new ApiError('The image could not be saved on the server.', 500);
        }
        return self::PREFIX . $name;
    }

    /** True for a URL returned by self::store() whose file still exists. */
    public static function isMediaRef(string $v): bool
    {
        if (!preg_match('#^api/media\?f=([a-f0-9]{24}\.(?:jpg|png|webp|gif))$#', $v, $m)) {
            return false;
        }
        return is_file(self::dir() . '/' . $m[1]);
    }

    /** GET api/media?f=<name>: sends an uploaded image. Only names made by self::store() are served. */
    public static function serve(): never
    {
        $f = (string) ($_GET['f'] ?? '');
        $path = self::dir() . '/' . $f;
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
}
