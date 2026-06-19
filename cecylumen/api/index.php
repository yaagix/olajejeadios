<?php

declare(strict_types=1);

require_once __DIR__ . '/lib/Response.php';
require_once __DIR__ . '/lib/AuthController.php';
require_once __DIR__ . '/lib/CensusController.php';

Response::cors();

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?? '/';

// Normaliza rutas: /cecylumen/api/auth/login -> /api/auth/login
$uri = preg_replace('#/cecylumen/api#', '/api', $uri) ?? $uri;
$uri = preg_replace('#/api/index\.php#', '/api', $uri) ?? $uri;
$uri = rtrim($uri, '/') ?: '/';

try {
    if ($method === 'GET' && $uri === '/api/health') {
        Response::json(['ok' => true, 'service' => 'cecylumen-api-php']);
    }

    $auth = new AuthController();
    $body = Response::readJsonBody();

    if ($method === 'POST' && $uri === '/api/auth/register') {
        $auth->register($body);
    }

    if ($method === 'POST' && $uri === '/api/auth/login') {
        $auth->login($body);
    }

    if ($method === 'POST' && $uri === '/api/auth/forgot-password') {
        $auth->forgotPassword($body);
    }

    if ($method === 'GET' && preg_match('#^/api/auth/reset-token/([^/]+)$#', $uri, $matches)) {
        $auth->verifyResetToken(urldecode($matches[1]));
    }

    if ($method === 'POST' && $uri === '/api/auth/reset-password') {
        $auth->resetPassword($body);
    }

    $census = new CensusController();

    if ($method === 'GET' && $uri === '/api/luminarias') {
        $census->getLuminarias();
    }

    if ($method === 'POST' && $uri === '/api/reportes') {
        $census->createReporte();
    }

    if ($method === 'POST' && $uri === '/api/soporte') {
        $census->createSoporte();
    }

    Response::json(['ok' => false, 'message' => 'Ruta no encontrada.'], 404);
} catch (PDOException $error) {
    error_log('DB error: ' . $error->getMessage());
    Response::json([
        'ok' => false,
        'message' => 'Error de base de datos. Verifica que MySQL esté activo y que ejecutaste sql/schema.sql.',
    ], 500);
} catch (Throwable $error) {
    error_log('API error: ' . $error->getMessage());
    Response::json(['ok' => false, 'message' => 'Error interno del servidor.'], 500);
}
