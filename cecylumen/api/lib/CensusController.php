<?php

require_once __DIR__ . '/Database.php';
require_once __DIR__ . '/Response.php';
require_once __DIR__ . '/UploadHelper.php';

class CensusController
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::connection();
    }

    public function getLuminarias(): void
    {
        $stmt = $this->db->query(
            'SELECT id, latitud, longitud, estado, ubicacion, descripcion, imagen_ruta
             FROM luminarias
             WHERE activa = 1
             ORDER BY id'
        );

        $rows = $stmt->fetchAll();
        $luminarias = array_map(static function (array $row): array {
            $imagenRuta = $row['imagen_ruta'] ?: ('images/luminarias/' . $row['id'] . '.svg');

            return [
                'id' => $row['id'],
                'lat' => (float) $row['latitud'],
                'lng' => (float) $row['longitud'],
                'estado' => $row['estado'],
                'ubicacion' => $row['ubicacion'],
                'descripcion' => $row['descripcion'] ?? '',
                'imagen_ruta' => $imagenRuta,
            ];
        }, $rows);

        Response::json(['ok' => true, 'luminarias' => $luminarias]);
    }

    public function createReporte(): void
    {
        $ubicacion = trim((string) ($_POST['ubicacion'] ?? ''));
        $latitud = trim((string) ($_POST['latitud'] ?? ''));
        $longitud = trim((string) ($_POST['longitud'] ?? ''));
        $estado = trim((string) ($_POST['estado'] ?? ''));
        $descripcion = trim((string) ($_POST['descripcion'] ?? ''));
        $usuarioId = (int) ($_POST['usuario_id'] ?? 0);

        if ($ubicacion === '' || $latitud === '' || $longitud === '') {
            Response::json(['ok' => false, 'message' => 'Coloca un puntero en el mapa para indicar la ubicación.'], 400);
        }

        if (!in_array($estado, ['bueno', 'moderado', 'critico'], true)) {
            Response::json(['ok' => false, 'message' => 'Selecciona un estado válido para la luminaria.'], 400);
        }

        if ($descripcion === '' || mb_strlen($descripcion) < 10) {
            Response::json(['ok' => false, 'message' => 'Describe los detalles de la luminaria (mínimo 10 caracteres).'], 400);
        }

        if (!is_numeric($latitud) || !is_numeric($longitud)) {
            Response::json(['ok' => false, 'message' => 'Las coordenadas del mapa no son válidas.'], 400);
        }

        try {
            $imagenRuta = UploadHelper::saveImage($_FILES['imagen'] ?? [], 'reportes');
        } catch (InvalidArgumentException $error) {
            Response::json(['ok' => false, 'message' => $error->getMessage()], 400);
        } catch (Throwable $error) {
            error_log('createReporte upload error: ' . $error->getMessage());
            Response::json(['ok' => false, 'message' => 'No se pudo guardar la imagen del reporte.'], 500);
        }

        $usuarioParam = $usuarioId > 0 ? $usuarioId : null;

        try {
            $this->db->beginTransaction();

            $insert = $this->db->prepare(
                'INSERT INTO reportes_luminarias
                 (usuario_id, ubicacion, latitud, longitud, estado, descripcion, imagen_ruta)
                 VALUES (?, ?, ?, ?, ?, ?, ?)'
            );
            $insert->execute([
                $usuarioParam,
                $ubicacion,
                $latitud,
                $longitud,
                $estado,
                $descripcion,
                $imagenRuta,
            ]);

            $reporteId = (int) $this->db->lastInsertId();

            $censo = $this->db->prepare(
                'INSERT INTO censo_zonas (reporte_id, zona, colonia, prioridad, visible_mapa)
                 VALUES (?, ?, ?, ?, 1)'
            );
            $prioridad = $estado === 'critico' ? 3 : ($estado === 'moderado' ? 2 : 1);
            $censo->execute([$reporteId, $ubicacion, 'Las Torres', $prioridad]);

            $this->db->commit();
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            error_log('createReporte DB error: ' . $error->getMessage());
            Response::json(['ok' => false, 'message' => 'No se pudo guardar el reporte en la base de datos.'], 500);
        }

        Response::json([
            'ok' => true,
            'message' => '¡Reporte enviado correctamente! Gracias por contribuir al censo.',
            'reporte_id' => $reporteId,
        ], 201);
    }

    public function createSoporte(): void
    {
        $tipoReporte = trim((string) ($_POST['tipo_reporte'] ?? ''));
        $descripcion = trim((string) ($_POST['descripcion'] ?? ''));
        $usuarioId = (int) ($_POST['usuario_id'] ?? 0);

        $tiposValidos = ['problema_sitio_web', 'informacion_falsa', 'otro'];
        if (!in_array($tipoReporte, $tiposValidos, true)) {
            Response::json(['ok' => false, 'message' => 'Tipo de reporte no válido.'], 400);
        }

        if ($descripcion === '' || mb_strlen($descripcion) < 10) {
            Response::json(['ok' => false, 'message' => 'Describe el problema con al menos 10 caracteres.'], 400);
        }

        $imagenRequerida = $tipoReporte === 'problema_sitio_web';
        $tieneImagen = isset($_FILES['imagen']) && ($_FILES['imagen']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE;

        if ($imagenRequerida && !$tieneImagen) {
            Response::json(['ok' => false, 'message' => 'Debes adjuntar una imagen que muestre el problema del sitio web.'], 400);
        }

        try {
            $imagenRuta = UploadHelper::saveImage($_FILES['imagen'] ?? [], 'soporte');
        } catch (InvalidArgumentException $error) {
            Response::json(['ok' => false, 'message' => $error->getMessage()], 400);
        } catch (Throwable $error) {
            error_log('createSoporte upload error: ' . $error->getMessage());
            Response::json(['ok' => false, 'message' => 'No se pudo guardar la imagen del reporte.'], 500);
        }

        $usuarioParam = $usuarioId > 0 ? $usuarioId : null;

        $insert = $this->db->prepare(
            'INSERT INTO reportes_soporte (usuario_id, tipo_reporte, descripcion, imagen_ruta)
             VALUES (?, ?, ?, ?)'
        );

        try {
            $insert->execute([$usuarioParam, $tipoReporte, $descripcion, $imagenRuta]);
        } catch (Throwable $error) {
            error_log('createSoporte DB error: ' . $error->getMessage());
            Response::json(['ok' => false, 'message' => 'No se pudo guardar el reporte de soporte.'], 500);
        }

        Response::json([
            'ok' => true,
            'message' => '¡Reporte enviado! Nuestro equipo lo revisará pronto.',
            'reporte_id' => (int) $this->db->lastInsertId(),
        ], 201);
    }
}
