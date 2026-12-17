/** Largest picture accepted for upload (same limit as backend/src/Services/ImageStore.php). */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const OK_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

/** Reads a picture chosen with a file input as a data: URL, or explains why it can't be used. */
export function readImageFile(file: File): Promise<{ ok: true; data: string } | { ok: false; error: string }> {
  if (!OK_TYPES.includes(file.type)) return Promise.resolve({ ok: false, error: 'Choose a JPG, PNG, WebP or GIF image.' });
  if (file.size > MAX_IMAGE_BYTES) return Promise.resolve({ ok: false, error: 'Images can be up to 4 MB.' });
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve({ ok: true, data: String(r.result) });
    r.onerror = () => resolve({ ok: false, error: 'That file could not be read. Try another one.' });
    r.readAsDataURL(file);
  });
}
