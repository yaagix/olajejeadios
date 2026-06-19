-- ============================================================
-- Censo de Alumbrado Público — CecyLumen (Las Torres)
-- MySQL 8+ / MariaDB 10.4+
-- Ejecuta este script completo al configurar tu base de datos.
-- ============================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS password_reset_tokens;
DROP TABLE IF EXISTS sesiones;
DROP TABLE IF EXISTS censo_zonas;
DROP TABLE IF EXISTS reportes_luminarias;
DROP TABLE IF EXISTS reportes_soporte;
DROP TABLE IF EXISTS mensajes_contacto;
DROP TABLE IF EXISTS luminarias;
DROP TABLE IF EXISTS usuarios;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================
-- USUARIOS — login.html, registro.html, olvide-contrasena.html
-- ============================================================
CREATE TABLE usuarios (
    id              INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
    nombre_completo VARCHAR(150) NOT NULL,
    email           VARCHAR(150) NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    telefono        VARCHAR(20) DEFAULT NULL,
    fecha_registro  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    activo          TINYINT(1) NOT NULL DEFAULT 1,
    ultimo_acceso   DATETIME DEFAULT NULL,
    UNIQUE KEY uq_usuarios_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- RECUPERACIÓN DE CONTRASEÑA — olvide-contrasena.html,
-- restablecer-contrasena.html
-- ============================================================
CREATE TABLE password_reset_tokens (
    id              INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
    usuario_id      INT UNSIGNED NOT NULL,
    token_hash      CHAR(64) NOT NULL COMMENT 'SHA-256 del token enviado por correo',
    expires_at      DATETIME NOT NULL,
    used_at         DATETIME DEFAULT NULL,
    ip_solicitud    VARCHAR(45) DEFAULT NULL,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_reset_usuario
        FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    KEY idx_reset_token_hash (token_hash),
    KEY idx_reset_expires (expires_at),
    KEY idx_reset_usuario (usuario_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- SESIONES — login.html (recordarme / sesión activa)
-- ============================================================
CREATE TABLE sesiones (
    id              INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
    usuario_id      INT UNSIGNED NOT NULL,
    token_hash      CHAR(64) NOT NULL,
    ip_address      VARCHAR(45) DEFAULT NULL,
    user_agent      VARCHAR(255) DEFAULT NULL,
    expires_at      DATETIME NOT NULL,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_sesiones_usuario
        FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE,
    KEY idx_sesiones_token (token_hash),
    KEY idx_sesiones_usuario (usuario_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- LUMINARIAS EN EL MAPA — dashboard.html (marcadores existentes)
-- ============================================================
CREATE TABLE luminarias (
    id              VARCHAR(10) PRIMARY KEY,
    latitud         DECIMAL(10, 8) NOT NULL,
    longitud        DECIMAL(11, 8) NOT NULL,
    estado          ENUM('bueno', 'moderado', 'critico') NOT NULL,
    ubicacion       VARCHAR(255) NOT NULL,
    descripcion     TEXT DEFAULT NULL,
    imagen_ruta     VARCHAR(500) DEFAULT NULL,
    activa          TINYINT(1) NOT NULL DEFAULT 1,
    fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_luminarias_estado (estado),
    KEY idx_luminarias_coords (latitud, longitud)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- REPORTES DE LUMINARIAS — dashboard.html (formulario reportar)
-- ============================================================
CREATE TABLE reportes_luminarias (
    id                  INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
    usuario_id          INT UNSIGNED DEFAULT NULL,
    ubicacion           VARCHAR(255) NOT NULL,
    latitud             DECIMAL(10, 8) NOT NULL,
    longitud            DECIMAL(11, 8) NOT NULL,
    estado              ENUM('bueno', 'moderado', 'critico') NOT NULL,
    descripcion         TEXT NOT NULL,
    imagen_ruta         VARCHAR(500) DEFAULT NULL,
    estado_seguimiento  ENUM('pendiente', 'en_revision', 'resuelto') NOT NULL DEFAULT 'pendiente',
    fecha_reporte       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_resuelto      DATETIME DEFAULT NULL,
    CONSTRAINT fk_reportes_usuario
        FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    KEY idx_reportes_seguimiento (estado_seguimiento),
    KEY idx_reportes_estado (estado),
    KEY idx_reportes_coords (latitud, longitud),
    KEY idx_reportes_fecha (fecha_reporte)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- CENSO COMUNITARIO — dashboard.html (agregación por zona)
-- ============================================================
CREATE TABLE censo_zonas (
    id              INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
    reporte_id      INT UNSIGNED NOT NULL,
    zona            VARCHAR(100) DEFAULT NULL,
    colonia         VARCHAR(100) DEFAULT 'Las Torres',
    prioridad       TINYINT UNSIGNED NOT NULL DEFAULT 1,
    visible_mapa    TINYINT(1) NOT NULL DEFAULT 1,
    fecha_agregado  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_censo_reporte
        FOREIGN KEY (reporte_id) REFERENCES reportes_luminarias(id) ON DELETE CASCADE,
    KEY idx_censo_zona (zona, colonia)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- ATENCIÓN AL CLIENTE — atencion.html
-- ============================================================
CREATE TABLE reportes_soporte (
    id              INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
    usuario_id      INT UNSIGNED DEFAULT NULL,
    tipo_reporte    ENUM('problema_sitio_web', 'informacion_falsa', 'otro') NOT NULL,
    descripcion     TEXT NOT NULL,
    imagen_ruta     VARCHAR(500) DEFAULT NULL,
    estado          ENUM('pendiente', 'en_revision', 'resuelto') NOT NULL DEFAULT 'pendiente',
    fecha_reporte   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_resuelto  DATETIME DEFAULT NULL,
    CONSTRAINT fk_soporte_usuario
        FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    KEY idx_soporte_tipo (tipo_reporte, estado),
    KEY idx_soporte_fecha (fecha_reporte)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- CONTACTO — index.html / atencion.html (formularios futuros)
-- ============================================================
CREATE TABLE mensajes_contacto (
    id              INT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
    usuario_id      INT UNSIGNED DEFAULT NULL,
    nombre          VARCHAR(150) DEFAULT NULL,
    email           VARCHAR(150) DEFAULT NULL,
    telefono        VARCHAR(20) DEFAULT NULL,
    canal           ENUM('correo', 'telefono', 'whatsapp', 'formulario') NOT NULL DEFAULT 'formulario',
    tipo_consulta   ENUM('reporte', 'informacion', 'soporte_web', 'otro') NOT NULL DEFAULT 'otro',
    mensaje         TEXT NOT NULL,
    respondido      TINYINT(1) NOT NULL DEFAULT 0,
    fecha_envio     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_contacto_usuario
        FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL,
    KEY idx_contacto_canal (canal),
    KEY idx_contacto_fecha (fecha_envio)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- DATOS INICIALES — luminarias del mapa (dashboard.html)
-- ============================================================
INSERT INTO luminarias (id, latitud, longitud, estado, ubicacion, descripcion, imagen_ruta) VALUES
('001', 19.62790000, -99.21980000, 'moderado', 'Calle Torre Satélite', 'Se enciende tarde, mantenimiento recomendado.', 'images/luminarias/001.svg'),
('002', 19.62820000, -99.21920000, 'critico', 'Calle Bugambilia', 'Foco apagado y poste con oxidación visible.', 'images/luminarias/002.svg'),
('003', 19.62680000, -99.22050000, 'moderado', 'Av. Torres Satélite', 'Luz tenue durante la noche.', 'images/luminarias/003.svg'),
('004', 19.62740000, -99.21880000, 'critico', 'Calle Torre Frontera', 'Cableado expuesto, riesgo para peatones.', 'images/luminarias/004.svg'),
('005', 19.62650000, -99.21950000, 'moderado', 'Calle Torre Chihuahua', 'Se enciende tarde, mantenimiento recomendado.', 'images/luminarias/005.svg'),
('006', 19.62800000, -99.22020000, 'bueno', 'Acceso CECYTEM', 'Funciona correctamente, reporte de constancia.', 'images/luminarias/006.svg');

-- Crea tu primer usuario desde registro.html o con:
-- INSERT INTO usuarios (nombre_completo, email, password_hash)
-- VALUES ('Tu Nombre', 'tu@correo.com', '<hash bcrypt generado por el servidor>');
