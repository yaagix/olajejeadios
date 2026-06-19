<?php
/**
 * Copia este archivo como config.local.php y ajusta tus credenciales.
 * config.local.php no se versiona (agrégalo a .gitignore si usas git).
 */

return [
    'db' => [
        'host' => 'localhost',
        'port' => 3306,
        'name' => 'cecylumen',
        'user' => 'root',
        'password' => '',
        'charset' => 'utf8mb4',
    ],
    'app' => [
        // URL del frontend (sin barra final), para enlaces de recuperación
        'frontend_url' => 'http://localhost/cecylumen/html',
        'reset_token_minutes' => 60,
    ],
    'mail' => [
        'from' => 'CecyLumen <CecyLumen@gmail.com>',
        // Si SMTP está vacío se usa mail() de PHP
        'smtp_host' => '',
        'smtp_port' => 587,
        'smtp_user' => '',
        'smtp_pass' => '',
    ],
];
