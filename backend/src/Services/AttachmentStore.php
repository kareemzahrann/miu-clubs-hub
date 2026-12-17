<?php
/**
 * Files attached to application forms (SR-12).
 *
 * Checks the file type by its contents, stores it, and lets only the applicant, that club's manager and the
 * administrator download it (NFR-12).
 */
declare(strict_types=1);

final class AttachmentStore
{
    public const MAX_BYTES = 5 * 1024 * 1024;

    /** File type from the file's first bytes (not its name). Returns [extension, mime] or null. */
    public static function sniff(string $b): ?array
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

    public static function dir(): string
    {
        $dir = __DIR__ . '/../../storage/attachments';
        if (!is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }
        return $dir;
    }

    /**
     * GET api/attachment?id=...: downloads an attachment. Allowed for the student who uploaded it, the
     * administrator, and the manager of a club the student applied to with this file.
     */
    public static function serve(): never
    {
        $id = (string) ($_GET['id'] ?? '');
        $a = preg_match('/^[a-f0-9]{24}$/', $id) ? q_one('SELECT * FROM attachments WHERE id = ?', [$id]) : null;
        $me = Auth::user();
        $ok = false;
        if ($a && $me) {
            $ok = $me['id'] === $a['user_id'] || Auth::isAdmin($me)
                || ($me['role'] === 'club_admin' && $me['managed_club_id'] !== null && q_val(
                    'SELECT 1 FROM applications WHERE user_id = ? AND club_id = ? AND answers LIKE ?',
                    [$a['user_id'], $me['managed_club_id'], '%' . $id . '%'],
                ));
        }
        $path = $a ? self::dir() . "/{$a['id']}.{$a['ext']}" : '';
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
}
