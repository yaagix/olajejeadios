<?php

require_once __DIR__ . '/Database.php';
require_once __DIR__ . '/Response.php';
require_once __DIR__ . '/Mailer.php';

class AuthController
{
    private PDO $db;
    private array $config;

    public function __construct()
    {
        $this->config = require __DIR__ . '/../config.php';
        $this->db = Database::connection();
    }

    public function register(array $body): void
    {
        $nombre = trim((string) ($body['nombre_completo'] ?? $body['fullname'] ?? ''));
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if ($nombre === '' || $email === '' || $password === '') {
            Response::json(['ok' => false, 'message' => 'Completa todos los campos.'], 400);
        }

        if (strlen($password) < 6) {
            Response::json(['ok' => false, 'message' => 'La contraseña debe tener al menos 6 caracteres.'], 400);
        }

        $stmt = $this->db->prepare('SELECT id FROM usuarios WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        if ($stmt->fetch()) {
            Response::json(['ok' => false, 'message' => 'Ese correo ya está registrado.'], 409);
        }

        $hash = password_hash($password, PASSWORD_BCRYPT);
        $insert = $this->db->prepare(
            'INSERT INTO usuarios (nombre_completo, email, password_hash) VALUES (?, ?, ?)'
        );
        $insert->execute([$nombre, $email, $hash]);

        Response::json([
            'ok' => true,
            'message' => 'Cuenta creada correctamente. Ya puedes iniciar sesión.',
        ], 201);
    }

    public function login(array $body): void
    {
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if ($email === '' || $password === '') {
            Response::json(['ok' => false, 'message' => 'Completa correo y contraseña.'], 400);
        }

        $stmt = $this->db->prepare(
            'SELECT id, nombre_completo, email, password_hash, activo FROM usuarios WHERE email = ? LIMIT 1'
        );
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        if (!$user || !(int) $user['activo']) {
            Response::json(['ok' => false, 'message' => 'Correo o contraseña incorrectos.'], 401);
        }

        if (!password_verify($password, $user['password_hash'])) {
            Response::json(['ok' => false, 'message' => 'Correo o contraseña incorrectos.'], 401);
        }

        $update = $this->db->prepare('UPDATE usuarios SET ultimo_acceso = NOW() WHERE id = ?');
        $update->execute([(int) $user['id']]);

        Response::json([
            'ok' => true,
            'message' => 'Inicio de sesión exitoso.',
            'user' => [
                'id' => (int) $user['id'],
                'nombre_completo' => $user['nombre_completo'],
                'email' => $user['email'],
            ],
        ]);
    }

    public function forgotPassword(array $body): void
    {
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $genericMessage =
            'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña en unos minutos.';

        if ($email === '') {
            Response::json(['ok' => false, 'message' => 'Ingresa tu correo electrónico.'], 400);
        }

        $stmt = $this->db->prepare(
            'SELECT id, nombre_completo, email, activo FROM usuarios WHERE email = ? LIMIT 1'
        );
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        if ($user && (int) $user['activo']) {
            $rawToken = bin2hex(random_bytes(32));
            $tokenHash = hash('sha256', $rawToken);
            $minutes = (int) ($this->config['app']['reset_token_minutes'] ?? 60);

            $invalidate = $this->db->prepare(
                'UPDATE password_reset_tokens SET used_at = NOW() WHERE usuario_id = ? AND used_at IS NULL'
            );
            $invalidate->execute([(int) $user['id']]);

            $insert = $this->db->prepare(
                'INSERT INTO password_reset_tokens (usuario_id, token_hash, expires_at, ip_solicitud)
                 VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE), ?)'
            );
            $insert->execute([
                (int) $user['id'],
                $tokenHash,
                $minutes,
                $this->clientIp(),
            ]);

            $frontend = rtrim($this->config['app']['frontend_url'], '/');
            $resetUrl = $frontend . '/restablecer-contrasena.html?token=' . urlencode($rawToken);

            try {
                Mailer::sendPasswordReset($user['email'], $user['nombre_completo'], $resetUrl, $this->config);
            } catch (Throwable $error) {
                error_log('forgotPassword mail error: ' . $error->getMessage());
                Response::json([
                    'ok' => false,
                    'message' => 'El servidor de correo no está configurado. Revisa la sección mail en config.local.php.',
                ], 503);
            }
        }

        Response::json(['ok' => true, 'message' => $genericMessage]);
    }

    public function verifyResetToken(string $token): void
    {
        if ($token === '') {
            Response::json(['ok' => false, 'message' => 'Enlace inválido.'], 400);
        }

        $tokenHash = hash('sha256', $token);
        $stmt = $this->db->prepare(
            'SELECT prt.expires_at, prt.used_at, u.email, u.nombre_completo
             FROM password_reset_tokens prt
             INNER JOIN usuarios u ON u.id = prt.usuario_id
             WHERE prt.token_hash = ?
             LIMIT 1'
        );
        $stmt->execute([$tokenHash]);
        $record = $stmt->fetch();

        if (!$record || $record['used_at'] || strtotime($record['expires_at']) < time()) {
            Response::json(['ok' => false, 'message' => 'El enlace expiró o ya fue utilizado.'], 400);
        }

        Response::json([
            'ok' => true,
            'email' => $record['email'],
            'nombre' => $record['nombre_completo'],
        ]);
    }

    public function resetPassword(array $body): void
    {
        $token = trim((string) ($body['token'] ?? ''));
        $password = (string) ($body['password'] ?? '');
        $confirm = (string) ($body['confirmPassword'] ?? $body['confirm_password'] ?? '');

        if ($token === '' || $password === '' || $confirm === '') {
            Response::json(['ok' => false, 'message' => 'Completa todos los campos.'], 400);
        }

        if (strlen($password) < 6) {
            Response::json(['ok' => false, 'message' => 'La contraseña debe tener al menos 6 caracteres.'], 400);
        }

        if ($password !== $confirm) {
            Response::json(['ok' => false, 'message' => 'Las contraseñas no coinciden.'], 400);
        }

        $tokenHash = hash('sha256', $token);
        $stmt = $this->db->prepare(
            'SELECT id, usuario_id, expires_at, used_at
             FROM password_reset_tokens
             WHERE token_hash = ?
             LIMIT 1'
        );
        $stmt->execute([$tokenHash]);
        $record = $stmt->fetch();

        if (!$record || $record['used_at'] || strtotime($record['expires_at']) < time()) {
            Response::json(['ok' => false, 'message' => 'El enlace expiró o ya fue utilizado.'], 400);
        }

        $passwordHash = password_hash($password, PASSWORD_BCRYPT);

        try {
            $this->db->beginTransaction();

            $updateUser = $this->db->prepare('UPDATE usuarios SET password_hash = ? WHERE id = ?');
            $updateUser->execute([$passwordHash, (int) $record['usuario_id']]);

            $markUsed = $this->db->prepare('UPDATE password_reset_tokens SET used_at = NOW() WHERE id = ?');
            $markUsed->execute([(int) $record['id']]);

            $invalidate = $this->db->prepare(
                'UPDATE password_reset_tokens SET used_at = NOW() WHERE usuario_id = ? AND used_at IS NULL'
            );
            $invalidate->execute([(int) $record['usuario_id']]);

            $this->db->commit();
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }

        Response::json([
            'ok' => true,
            'message' => 'Contraseña actualizada. Ya puedes iniciar sesión con tu nueva contraseña.',
        ]);
    }

    private function clientIp(): ?string
    {
        $forwarded = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '';
        if ($forwarded !== '') {
            return trim(explode(',', $forwarded)[0]);
        }

        return $_SERVER['REMOTE_ADDR'] ?? null;
    }
}
