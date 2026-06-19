require('dotenv').config();

const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors({
    origin: true,
    credentials: true
}));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'cecylumen-api' });
});

app.post('/api/auth/register', authRoutes.register);
app.post('/api/auth/login', authRoutes.login);
app.post('/api/auth/forgot-password', authRoutes.forgotPassword);
app.get('/api/auth/reset-token/:token', authRoutes.verifyResetToken);
app.post('/api/auth/reset-password', authRoutes.resetPassword);

app.use((_req, res) => {
    res.status(404).json({ ok: false, message: 'Ruta no encontrada.' });
});

app.use((error, _req, res, _next) => {
    console.error('Unhandled error:', error);
    res.status(500).json({ ok: false, message: 'Error interno del servidor.' });
});

app.listen(PORT, () => {
    console.log(`CecyLumen API escuchando en http://localhost:${PORT}`);
});
