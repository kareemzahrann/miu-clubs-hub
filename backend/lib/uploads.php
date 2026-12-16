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

/* ---------- Application attachments (CV, portfolio, audition clip, ...) ---------- */

const ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;

/** File type from the file's first bytes (not its name). Returns [extension, mime] or null. */
function sniff_attachment(string $b): ?array
{
    $head = substr($b, 0, 16);
    if (str_starts_with($head, '%PDF-')) return ['pdf', 'application/pdf'];
    if (str_starts_with($head, "\x89PNG")) return ['png', 'image/png'];
    if (str_starts_with($head, "\xFF\xD8\xFF")) return ['jpg', 'image/jpeg'];
    if (str_starts_with($head, 'GIF8')) return ['gif', 'image/gif'];
    if (str_starts_with($head, 'RIFF') && substr($b, 8, 4) === 'WEBP') return ['webp', 'image/webp'];
    if (str_starts_with($head, 'RIFF') && substr($b, 8, 4) === 'WAVE') return ['wav', 'audio/wav'];
    if (str_starts_with($head, 'ID3') || preg_match('/^\xFF[\xFB\xF3\xF2]/', $head)) return ['mp3', 'audio/mpeg'];
    if (substr($b, 4, 4) === 'ftyp') {
        $brand = substr($b, 8, 4);
        if ($brand === 'M4A ') return ['m4a', 'audio/mp4'];
        if ($brand === 'qt  ') return ['mov', 'video/quicktime'];
        return ['mp4', 'video/mp4'];
    }
    if (str_starts_with($head, "PK\x03\x04") && str_contains($b, 'word/')) {
        return ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
    }
    return null;
}

function attachments_dir(): string
{
    $dir = __DIR__ . '/../storage/attachments';
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    return $dir;
}

/**
 * POST uploadAttachment {data, name}: a student attaches a file to an application form.
 * Checked by its contents: PDF, Word (.docx), images, MP3/M4A/WAV audio or MP4/MOV video, up to 5 MB.
 */
function action_uploadAttachment(array $in)
{
    $u = require_student('Only students attach files to applications.');
    $data = (string) ($in['data'] ?? '');
    if (!preg_match('#^data:[^;,]*(;[^,]*)?;base64,([A-Za-z0-9+/=\s]+)$#', $data, $m)) {
        throw new ApiError('That file could not be read. Try another one.');
    }
    $bytes = base64_decode(preg_replace('/\s+/', '', $m[2]), true);
    if ($bytes === false || $bytes === '') {
        throw new ApiError('That file could not be read. Try another one.');
    }
    if (strlen($bytes) > ATTACHMENT_MAX_BYTES) {
        throw new ApiError('Files can be up to 5 MB.');
    }
    $type = sniff_attachment($bytes);
    if (!$type) {
        throw new ApiError('Use a PDF, Word (.docx), image, MP3/M4A/WAV or MP4/MOV file.');
    }
    [$ext, $mime] = $type;
    $name = trim(preg_replace('/[\x00-\x1F\x7F\/\\\\]+/', '', (string) ($in['name'] ?? ''))) ?: "file.$ext";
    $name = mb_substr($name, 0, 150);
    $id = bin2hex(random_bytes(12));
    if (file_put_contents(attachments_dir() . "/$id.$ext", $bytes) === false) {
        throw new ApiError('The file could not be saved on the server.', 500);
    }
    q('INSERT INTO attachments (id, user_id, name, mime, ext, size, created_at) VALUES (?,?,?,?,?,?,?)', [$id, $u['id'], $name, $mime, $ext, strlen($bytes), now_db()]);
    return ['id' => $id, 'name' => $name, 'size' => strlen($bytes), 'type' => $mime];
}

/**
 * GET api/attachment?id=...: downloads an attachment. Allowed for the student who uploaded it, the
 * administrator, and the manager of a club the student applied to with this file.
 */
function serve_attachment(): never
{
    $id = (string) ($_GET['id'] ?? '');
    $a = preg_match('/^[a-f0-9]{24}$/', $id) ? q_one('SELECT * FROM attachments WHERE id = ?', [$id]) : null;
    $me = current_user();
    $ok = false;
    if ($a && $me) {
        $ok = $me['id'] === $a['user_id'] || is_platform_admin($me)
            || ($me['role'] === 'club_admin' && $me['managed_club_id'] !== null && q_val(
                'SELECT 1 FROM applications WHERE user_id = ? AND club_id = ? AND answers LIKE ?',
                [$a['user_id'], $me['managed_club_id'], '%' . $id . '%'],
            ));
    }
    $path = $a ? attachments_dir() . "/{$a['id']}.{$a['ext']}" : '';
    if (!$ok || !is_file($path)) {
        http_response_code($me ? 404 : 401);
        header('Content-Type: text/plain; charset=utf-8');
        echo $me ? 'Not found' : 'Log in to download this file.';
        exit;
    }
    header('Content-Type: ' . $a['mime']);
    header('Content-Length: ' . filesize($path));
    header('Content-Disposition: attachment; filename="' . str_replace(['"', "\r", "\n"], '', $a['name']) . '"; filename*=UTF-8\'\'' . rawurlencode($a['name']));
    header('X-Content-Type-Options: nosniff');
    header("Content-Security-Policy: default-src 'none'");
    header('Cache-Control: private, no-store');
    readfile($path);
    exit;
}
