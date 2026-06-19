<?php

class Mailer
{
    public static function sendPasswordReset(
        string $to,
        string $nombre,
        string $resetUrl,
        array $config
    ): void {
        $from = $config['mail']['from'] ?? 'CecyLumen <noreply@localhost>';
        $subject = 'Restablece tu contraseña — CecyLumen';
        $body = "Hola {$nombre},\n\n"
            . "Recibimos una solicitud para restablecer tu contraseña en CecyLumen.\n"
            . "Abre este enlace (válido por tiempo limitado):\n\n{$resetUrl}\n\n"
            . "Si no solicitaste este cambio, ignora este correo.\n";

        $smtpHost = trim((string) ($config['mail']['smtp_host'] ?? ''));

        if ($smtpHost !== '') {
            self::sendViaSmtp($to, $subject, $body, $from, $config['mail']);
            return;
        }

        $headers = [
            'MIME-Version: 1.0',
            'Content-type: text/plain; charset=utf-8',
            'From: ' . $from,
        ];

        if (!@mail($to, $subject, $body, implode("\r\n", $headers))) {
            throw new RuntimeException('SMTP: no se pudo enviar el correo con mail(). Configura SMTP en config.local.php.');
        }
    }

    private static function sendViaSmtp(
        string $to,
        string $subject,
        string $body,
        string $from,
        array $mailConfig
    ): void {
        $host = $mailConfig['smtp_host'];
        $port = (int) ($mailConfig['smtp_port'] ?? 587);
        $user = (string) ($mailConfig['smtp_user'] ?? '');
        $pass = (string) ($mailConfig['smtp_pass'] ?? '');

        $socket = @stream_socket_client("tcp://{$host}:{$port}", $errno, $errstr, 15);
        if (!$socket) {
            throw new RuntimeException("SMTP: no se pudo conectar a {$host}:{$port} ({$errstr})");
        }

        self::expect($socket, 220);
        self::command($socket, 'EHLO localhost');
        self::command($socket, 'STARTTLS');
        stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT);
        self::command($socket, 'EHLO localhost');

        if ($user !== '') {
            self::command($socket, 'AUTH LOGIN');
            self::command($socket, base64_encode($user));
            self::command($socket, base64_encode($pass));
        }

        self::command($socket, 'MAIL FROM:<' . self::extractEmail($from) . '>');
        self::command($socket, 'RCPT TO:<' . $to . '>');
        self::command($socket, 'DATA');

        $message = "Subject: {$subject}\r\n"
            . "From: {$from}\r\n"
            . "To: {$to}\r\n"
            . "MIME-Version: 1.0\r\n"
            . "Content-Type: text/plain; charset=utf-8\r\n"
            . "\r\n"
            . $body . "\r\n.";

        fwrite($socket, $message . "\r\n");
        self::expect($socket, 250);
        self::command($socket, 'QUIT');
        fclose($socket);
    }

    private static function command($socket, string $command): void
    {
        fwrite($socket, $command . "\r\n");
        self::expect($socket, null);
    }

    private static function expect($socket, ?int $code): void
    {
        $response = '';
        while ($line = fgets($socket, 515)) {
            $response .= $line;
            if (isset($line[3]) && $line[3] === ' ') {
                break;
            }
        }

        if ($code !== null && strpos($response, (string) $code) !== 0) {
            throw new RuntimeException('SMTP: respuesta inesperada: ' . trim($response));
        }
    }

    private static function extractEmail(string $from): string
    {
        if (preg_match('/<([^>]+)>/', $from, $matches)) {
            return $matches[1];
        }

        return $from;
    }
}
