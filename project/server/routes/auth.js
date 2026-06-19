const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { sendPasswordResetEmail } = require('../services/email');

const RESET_MINUTES = Number(process.env.RESET_TOKEN_MINUTES) || 60;
const GENERIC_RESET_MESSAGE =
    'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña en unos minutos.';

function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

function getClientIp(req) {
    return req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || null;
}

function getFrontendUrl() {
    return (process.env.APP_FRONTEND_URL || 'http://127.0.0.1:5500/html').replace(/\/$/, '');
}

async function findUserByEmail(email) {
    const [rows] = await pool.query(
        'SELECT id, nombre_completo, email, activo FROM usuarios WHERE email = :email LIMIT 1',
        { email }
    );
    return rows[0] || null;
}

async function register(req, res) {
    try {
        const nombre = String(req.body.nombre_completo || req.body.fullname || '').trim();
        const email = String(req.body.email || '').trim().toLowerCase();
        const password = String(req.body.password || '');

        if (!nombre || !email || !password) {
            return res.status(400).json({ ok: false, message: 'Completa todos los campos.' });
        }

        if (password.length < 6) {
            return res.status(400).json({ ok: false, message: 'La contraseña debe tener al menos 6 caracteres.' });
        }

        const existing = await findUserByEmail(email);
        if (existing) {
            return res.status(409).json({ ok: false, message: 'Ese correo ya está registrado.' });
        }

        const passwordHash = await bcrypt.hash(password, 10);
        await pool.query(
            `INSERT INTO usuarios (nombre_completo, email, password_hash)
             VALUES (:nombre, :email, :passwordHash)`,
            { nombre, email, passwordHash }
        );

        return res.status(201).json({ ok: true, message: 'Cuenta creada correctamente. Ya puedes iniciar sesión.' });
    } catch (error) {
        console.error('register error:', error);
        return res.status(500).json({ ok: false, message: 'No se pudo completar el registro.' });
    }
}

async function login(req, res) {
    try {
        const email = String(req.body.email || '').trim().toLowerCase();
        const password = String(req.body.password || '');

        if (!email || !password) {
            return res.status(400).json({ ok: false, message: 'Completa correo y contraseña.' });
        }

        const [rows] = await pool.query(
            'SELECT id, nombre_completo, email, password_hash, activo FROM usuarios WHERE email = :email LIMIT 1',
            { email }
        );
        const user = rows[0];

        if (!user || !user.activo) {
            return res.status(401).json({ ok: false, message: 'Correo o contraseña incorrectos.' });
        }

        const valid = await bcrypt.compare(password, user.password_hash);
        if (!valid) {
            return res.status(401).json({ ok: false, message: 'Correo o contraseña incorrectos.' });
        }

        await pool.query('UPDATE usuarios SET ultimo_acceso = NOW() WHERE id = :id', { id: user.id });

        return res.json({
            ok: true,
            message: 'Inicio de sesión exitoso.',
            user: {
                id: user.id,
                nombre_completo: user.nombre_completo,
                email: user.email
            }
        });
    } catch (error) {
        console.error('login error:', error);
        return res.status(500).json({ ok: false, message: 'No se pudo iniciar sesión.' });
    }
}

async function forgotPassword(req, res) {
    try {
        const email = String(req.body.email || '').trim().toLowerCase();

        if (!email) {
            return res.status(400).json({ ok: false, message: 'Ingresa tu correo electrónico.' });
        }

        const user = await findUserByEmail(email);

        if (user && user.activo) {
            const rawToken = crypto.randomBytes(32).toString('hex');
            const tokenHash = hashToken(rawToken);
            const expiresAt = new Date(Date.now() + RESET_MINUTES * 60 * 1000);

            await pool.query(
                'UPDATE password_reset_tokens SET used_at = NOW() WHERE usuario_id = :usuarioId AND used_at IS NULL',
                { usuarioId: user.id }
            );

            await pool.query(
                `INSERT INTO password_reset_tokens (usuario_id, token_hash, expires_at, ip_solicitud)
                 VALUES (:usuarioId, :tokenHash, :expiresAt, :ip)`,
                {
                    usuarioId: user.id,
                    tokenHash,
                    expiresAt,
                    ip: getClientIp(req)
                }
            );

            const resetUrl = `${getFrontendUrl()}/restablecer-contrasena.html?token=${rawToken}`;
            await sendPasswordResetEmail({
                to: user.email,
                nombre: user.nombre_completo,
                resetUrl
            });
        }

        return res.json({ ok: true, message: GENERIC_RESET_MESSAGE });
    } catch (error) {
        console.error('forgotPassword error:', error);

        if (String(error.message).includes('SMTP')) {
            return res.status(503).json({
                ok: false,
                message: 'El servidor de correo no está configurado. Revisa SMTP en el archivo .env del servidor.'
            });
        }

        return res.status(500).json({ ok: false, message: 'No se pudo procesar la solicitud.' });
    }
}

async function verifyResetToken(req, res) {
    try {
        const token = String(req.params.token || '').trim();
        if (!token) {
            return res.status(400).json({ ok: false, message: 'Enlace inválido.' });
        }

        const tokenHash = hashToken(token);
        const [rows] = await pool.query(
            `SELECT prt.id, prt.expires_at, prt.used_at, u.email, u.nombre_completo
             FROM password_reset_tokens prt
             INNER JOIN usuarios u ON u.id = prt.usuario_id
             WHERE prt.token_hash = :tokenHash
             LIMIT 1`,
            { tokenHash }
        );

        const record = rows[0];
        if (!record || record.used_at || new Date(record.expires_at) < new Date()) {
            return res.status(400).json({ ok: false, message: 'El enlace expiró o ya fue utilizado.' });
        }

        return res.json({
            ok: true,
            email: record.email,
            nombre: record.nombre_completo
        });
    } catch (error) {
        console.error('verifyResetToken error:', error);
        return res.status(500).json({ ok: false, message: 'No se pudo validar el enlace.' });
    }
}

async function resetPassword(req, res) {
    try {
        const token = String(req.body.token || '').trim();
        const password = String(req.body.password || '');
        const confirmPassword = String(req.body.confirmPassword || req.body.confirm_password || '');

        if (!token || !password || !confirmPassword) {
            return res.status(400).json({ ok: false, message: 'Completa todos los campos.' });
        }

        if (password.length < 6) {
            return res.status(400).json({ ok: false, message: 'La contraseña debe tener al menos 6 caracteres.' });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({ ok: false, message: 'Las contraseñas no coinciden.' });
        }

        const tokenHash = hashToken(token);
        const [rows] = await pool.query(
            `SELECT prt.id, prt.usuario_id, prt.expires_at, prt.used_at
             FROM password_reset_tokens prt
             WHERE prt.token_hash = :tokenHash
             LIMIT 1`,
            { tokenHash }
        );

        const record = rows[0];
        if (!record || record.used_at || new Date(record.expires_at) < new Date()) {
            return res.status(400).json({ ok: false, message: 'El enlace expiró o ya fue utilizado.' });
        }

        const passwordHash = await bcrypt.hash(password, 10);

        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            await connection.query(
                'UPDATE usuarios SET password_hash = :passwordHash WHERE id = :usuarioId',
                { passwordHash, usuarioId: record.usuario_id }
            );
            await connection.query(
                'UPDATE password_reset_tokens SET used_at = NOW() WHERE id = :id',
                { id: record.id }
            );
            await connection.query(
                'UPDATE password_reset_tokens SET used_at = NOW() WHERE usuario_id = :usuarioId AND used_at IS NULL',
                { usuarioId: record.usuario_id }
            );
            await connection.commit();
        } catch (transactionError) {
            await connection.rollback();
            throw transactionError;
        } finally {
            connection.release();
        }

        return res.json({
            ok: true,
            message: 'Contraseña actualizada. Ya puedes iniciar sesión con tu nueva contraseña.'
        });
    } catch (error) {
        console.error('resetPassword error:', error);
        return res.status(500).json({ ok: false, message: 'No se pudo restablecer la contraseña.' });
    }
}

module.exports = {
    register,
    login,
    forgotPassword,
    verifyResetToken,
    resetPassword
};
