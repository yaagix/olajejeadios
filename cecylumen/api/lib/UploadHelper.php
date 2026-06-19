<?php

class UploadHelper
{
    private const ALLOWED_TYPES = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
    ];

    private const MAX_BYTES = 5 * 1024 * 1024;

    public static function saveImage(array $file, string $subdir): ?string
    {
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
            return null;
        }

        if (($file['error'] ?? UPLOAD_ERR_OK) !== UPLOAD_ERR_OK) {
            throw new InvalidArgumentException('No se pudo subir la imagen. Intenta de nuevo.');
        }

        if (($file['size'] ?? 0) > self::MAX_BYTES) {
            throw new InvalidArgumentException('La imagen no debe superar 5 MB.');
        }

        $mime = mime_content_type($file['tmp_name']);
        if (!isset(self::ALLOWED_TYPES[$mime])) {
            throw new InvalidArgumentException('Solo se permiten imágenes JPG, PNG, WEBP o GIF.');
        }

        $uploadRoot = dirname(__DIR__, 2) . '/uploads/' . trim($subdir, '/');
        if (!is_dir($uploadRoot) && !mkdir($uploadRoot, 0755, true)) {
            throw new RuntimeException('No se pudo crear la carpeta de subidas.');
        }

        $extension = self::ALLOWED_TYPES[$mime];
        $filename = date('Ymd_His') . '_' . bin2hex(random_bytes(6)) . '.' . $extension;
        $destination = $uploadRoot . '/' . $filename;

        if (!move_uploaded_file($file['tmp_name'], $destination)) {
            throw new RuntimeException('No se pudo guardar la imagen en el servidor.');
        }

        return 'uploads/' . trim($subdir, '/') . '/' . $filename;
    }
}
