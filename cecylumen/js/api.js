/**
 * Cliente HTTP compartido para la API CecyLumen (PHP + Apache/XAMPP).
 * Sobrescribe con window.CECYLUMEN_API_BASE si tu API corre en otra URL.
 */
(function () {
    function resolveApiBase() {
        if (window.CECYLUMEN_API_BASE) {
            return String(window.CECYLUMEN_API_BASE).replace(/\/$/, '');
        }

        const { origin, pathname, protocol } = window.location;

        if (protocol === 'file:' || origin.includes(':5500')) {
            return 'http://localhost/cecylumen';
        }

        const htmlIndex = pathname.indexOf('/html/');
        if (htmlIndex !== -1) {
            return origin + pathname.slice(0, htmlIndex);
        }

        return origin + '/cecylumen';
    }

    const API_BASE = resolveApiBase();

    async function apiRequest(path, options = {}) {
        const isFormData = options.body instanceof FormData;
        const config = {
            method: options.method || 'GET',
            headers: {
                Accept: 'application/json',
                ...(options.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
                ...(options.headers || {})
            }
        };

        if (options.body) {
            config.body = isFormData ? options.body : JSON.stringify(options.body);
        }

        let response;
        try {
            response = await fetch(`${API_BASE}${path}`, config);
        } catch (_networkError) {
            const error = new Error(
                'No se pudo conectar con el servidor. Abre el sitio desde XAMPP (http://localhost/cecylumen/html/) y verifica que Apache y MySQL estén activos.'
            );
            error.status = 0;
            throw error;
        }

        let data = null;

        try {
            data = await response.json();
        } catch (_error) {
            data = { ok: false, message: 'Respuesta inválida del servidor.' };
        }

        if (!response.ok) {
            const error = new Error(data.message || 'Error en la solicitud.');
            error.status = response.status;
            error.data = data;
            throw error;
        }

        return data;
    }

    function resolveAssetUrl(path) {
        if (!path) {
            return null;
        }
        if (/^https?:\/\//i.test(path)) {
            return path;
        }
        return `${API_BASE}/${String(path).replace(/^\//, '')}`;
    }

    function getStoredUserId() {
        try {
            const raw = sessionStorage.getItem('cecylumen_user');
            if (!raw) {
                return null;
            }
            const user = JSON.parse(raw);
            return user && user.id ? Number(user.id) : null;
        } catch (_error) {
            return null;
        }
    }

    window.CecyLumenApi = {
        baseUrl: API_BASE,
        request: apiRequest,
        resolveAssetUrl,
        getStoredUserId,
        register(payload) {
            return apiRequest('/api/auth/register', { method: 'POST', body: payload });
        },
        login(payload) {
            return apiRequest('/api/auth/login', { method: 'POST', body: payload });
        },
        forgotPassword(payload) {
            return apiRequest('/api/auth/forgot-password', { method: 'POST', body: payload });
        },
        verifyResetToken(token) {
            return apiRequest(`/api/auth/reset-token/${encodeURIComponent(token)}`);
        },
        resetPassword(payload) {
            return apiRequest('/api/auth/reset-password', { method: 'POST', body: payload });
        },
        getLuminarias() {
            return apiRequest('/api/luminarias');
        },
        submitReporte(formData) {
            const userId = getStoredUserId();
            if (userId) {
                formData.append('usuario_id', String(userId));
            }
            return apiRequest('/api/reportes', { method: 'POST', body: formData });
        },
        submitSoporte(formData) {
            const userId = getStoredUserId();
            if (userId) {
                formData.append('usuario_id', String(userId));
            }
            return apiRequest('/api/soporte', { method: 'POST', body: formData });
        }
    };
})();
