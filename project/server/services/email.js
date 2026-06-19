const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
    if (transporter) {
        return transporter;
    }

    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
        throw new Error('SMTP_USER y SMTP_PASS deben estar configurados en .env');
    }

    transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST || 'smtp.gmail.com',
        port: Number(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
        }
    });

    return transporter;
}

async function sendPasswordResetEmail({ to, nombre, resetUrl }) {
    const mailFrom = process.env.MAIL_FROM || process.env.SMTP_USER;
    const transport = getTransporter();

    await transport.sendMail({
        from: mailFrom,
        to,
        subject: 'Restablece tu contraseña — CecyLumen',
        text: [
            `Hola ${nombre},`,
            '',
            'Recibimos una solicitud para restablecer la contraseña de tu cuenta en CecyLumen.',
            'Si fuiste tú, abre este enlace (válido por tiempo limitado):',
            resetUrl,
            '',
            'Si no solicitaste este cambio, ignora este correo.',
            '',
            '— Equipo CecyLumen'
        ].join('\n'),
        html: `
            <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#1e293b;">
                <h2 style="color:#2563eb;">Restablecer contraseña</h2>
                <p>Hola <strong>${nombre}</strong>,</p>
                <p>Recibimos una solicitud para restablecer la contraseña de tu cuenta en CecyLumen.</p>
                <p style="margin:24px 0;">
                    <a href="${resetUrl}" style="background:#2563eb;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:700;">
                        Restablecer mi contraseña
                    </a>
                </p>
                <p style="font-size:14px;color:#64748b;">Si el botón no funciona, copia y pega este enlace en tu navegador:<br>${resetUrl}</p>
                <p style="font-size:14px;color:#64748b;">Si no solicitaste este cambio, puedes ignorar este correo.</p>
            </div>
        `
    });
}

module.exports = {
    sendPasswordResetEmail
};
