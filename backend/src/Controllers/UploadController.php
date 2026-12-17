<?php
/**
 * Controller: picture and file uploads.
 */
declare(strict_types=1);

final class UploadController
{
    /** POST uploadImage {data}: club managers and the administrator upload a picture; returns its URL. */
    public function uploadImage(array $in)
    {
        $u = Auth::requireUser();
        if ($u['role'] === 'student') {
            throw new ApiError('Only club managers and the administrator can upload images.', 403);
        }
        return ImageStore::store((string) ($in['data'] ?? ''));
    }

    /**
     * POST uploadAttachment {data, name}: a student attaches a file to an application form.
     * Checked by its contents: PDF, Word (.docx), images, MP3/M4A/WAV audio or MP4/MOV video, up to 5 MB.
     */
    public function uploadAttachment(array $in)
    {
        $u = Auth::requireStudent('Only students attach files to applications.');
        $data = (string) ($in['data'] ?? '');
        if (!preg_match('#^data:[^;,]*(;[^,]*)?;base64,([A-Za-z0-9+/=\s]+)$#', $data, $m)) {
            throw new ApiError('That file could not be read. Try another one.');
        }
        $bytes = base64_decode(preg_replace('/\s+/', '', $m[2]), true);
        if ($bytes === false || $bytes === '') {
            throw new ApiError('That file could not be read. Try another one.');
        }
        if (strlen($bytes) > AttachmentStore::MAX_BYTES) {
            throw new ApiError('Files can be up to 5 MB.');
        }
        $type = AttachmentStore::sniff($bytes);
        if (!$type) {
            throw new ApiError('Use a PDF, Word (.docx), image, MP3/M4A/WAV or MP4/MOV file.');
        }
        [$ext, $mime] = $type;
        $name = trim(preg_replace('/[\x00-\x1F\x7F\/\\\\]+/', '', (string) ($in['name'] ?? ''))) ?: "file.$ext";
        $name = mb_substr($name, 0, 150);
        $id = bin2hex(random_bytes(12));
        if (file_put_contents(AttachmentStore::dir() . "/$id.$ext", $bytes) === false) {
            throw new ApiError('The file could not be saved on the server.', 500);
        }
        q('INSERT INTO attachments (id, user_id, name, mime, ext, size, created_at) VALUES (?,?,?,?,?,?,?)', [$id, $u['id'], $name, $mime, $ext, strlen($bytes), now_db()]);
        return ['id' => $id, 'name' => $name, 'size' => strlen($bytes), 'type' => $mime];
    }
}
