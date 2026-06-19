/**
 * Dashboard — Mapa interactivo + formulario de reporte
 * Usa Leaflet.js para mostrar luminarias y colocar punteros al reportar.
 */

const ESTADO_CONFIG = {
    bueno: { label: 'Ideal', color: '#22c55e', className: 'status-badge--ideal' },
    moderado: { label: 'Moderado', color: '#f97316', className: 'status-badge--moderado' },
    critico: { label: 'Crítico', color: '#ef4444', className: 'status-badge--critico' }
};

const MAP_BOUNDS = L.latLngBounds(
    [19.6245, -99.2235],
    [19.6310, -99.2155]
);

const FALLBACK_LUMINARIAS = [
    {
        id: '001',
        lat: 19.62790,
        lng: -99.21980,
        estado: 'moderado',
        ubicacion: 'Calle Torre Satélite',
        descripcion: 'Se enciende tarde, mantenimiento recomendado.',
        imagen_ruta: 'images/luminarias/001.svg'
    },
    {
        id: '002',
        lat: 19.62820,
        lng: -99.21920,
        estado: 'critico',
        ubicacion: 'Calle Bugambilia',
        descripcion: 'Foco apagado y poste con oxidación visible.',
        imagen_ruta: 'images/luminarias/002.svg'
    },
    {
        id: '003',
        lat: 19.62680,
        lng: -99.22050,
        estado: 'moderado',
        ubicacion: 'Av. Torres Satélite',
        descripcion: 'Luz tenue durante la noche.',
        imagen_ruta: 'images/luminarias/003.svg'
    },
    {
        id: '004',
        lat: 19.62740,
        lng: -99.21880,
        estado: 'critico',
        ubicacion: 'Calle Torre Frontera',
        descripcion: 'Cableado expuesto, riesgo para peatones.',
        imagen_ruta: 'images/luminarias/004.svg'
    },
    {
        id: '005',
        lat: 19.62650,
        lng: -99.21950,
        estado: 'moderado',
        ubicacion: 'Calle Torre Chihuahua',
        descripcion: 'Se enciende tarde, mantenimiento recomendado.',
        imagen_ruta: 'images/luminarias/005.svg'
    },
    {
        id: '006',
        lat: 19.62800,
        lng: -99.22020,
        estado: 'bueno',
        ubicacion: 'Acceso CECYTEM',
        descripcion: 'Funciona correctamente, reporte de constancia.',
        imagen_ruta: 'images/luminarias/006.svg'
    }
];

let luminarias = [];
let map;
let markersLayer;
let reportMarker = null;
let reportModeActive = false;
let selectedEstado = null;
let isSubmittingReport = false;

const detallePanel = document.getElementById('detalleMarcador');
const detalleEstadoBadge = document.getElementById('detalleEstadoBadge');
const detalleTitulo = document.getElementById('detalleTitulo');
const detalleLat = document.getElementById('detalleLat');
const detalleLng = document.getElementById('detalleLng');
const detalleUbicacion = document.getElementById('detalleUbicacion');
const detalleDescripcion = document.getElementById('detalleDescripcion');
const detalleImagenContenedor = document.getElementById('detalleImagenContenedor');
const detalleImagen = document.getElementById('detalleImagen');
const detalleImagenIcono = document.getElementById('detalleImagenIcono');
const detalleImagenTexto = document.getElementById('detalleImagenTexto');
const cerrarDetalleBtn = document.getElementById('cerrarDetalle');

const reportFormPanel = document.getElementById('reportFormPanel');
const openReportFormBtn = document.getElementById('openReportForm');
const closeReportFormBtn = document.getElementById('closeReportForm');
const cancelReportFormBtn = document.getElementById('cancelReportForm');
const reportForm = document.getElementById('reportForm');
const imagenInput = document.getElementById('imagenInput');
const uploadLabel = document.getElementById('uploadLabel');
const formSuccessMessage = document.getElementById('formSuccessMessage');
const submitReportBtn = reportForm.querySelector('.btn-submit');
const ubicacionInput = document.getElementById('ubicacion');
const descripcionInput = document.getElementById('descripcion');
const latitudInput = document.getElementById('latitud');
const longitudInput = document.getElementById('longitud');
const estadoHiddenInput = document.getElementById('estadoHidden');
const mapLegend = document.getElementById('mapLegend');
const reportModeHint = document.getElementById('reportModeHint');
const legendButtons = document.querySelectorAll('.legend-btn');
const mapContainer = document.getElementById('map');

function resolveImageUrl(path) {
    if (window.CecyLumenApi && typeof window.CecyLumenApi.resolveAssetUrl === 'function') {
        return window.CecyLumenApi.resolveAssetUrl(path);
    }
    return path;
}

function refreshMapSize() {
    if (map) {
        setTimeout(() => map.invalidateSize(), 320);
    }
}

function updateZoneSummary() {
    const counts = { bueno: 0, moderado: 0, critico: 0 };

    luminarias.forEach((item) => {
        counts[item.estado] += 1;
    });

    document.getElementById('statTotal').textContent = luminarias.length;
    document.getElementById('statIdeal').textContent = counts.bueno;
    document.getElementById('statModerado').textContent = counts.moderado;
    document.getElementById('statCritico').textContent = counts.critico;
}

function setFieldError(field, hasError) {
    const wrapper = field.closest('.form-field');
    if (wrapper) {
        wrapper.classList.toggle('form-field--error', hasError);
    }
}

function clearFormFieldErrors() {
    reportForm.querySelectorAll('.form-field--error').forEach((field) => {
        field.classList.remove('form-field--error');
    });
}

function createMarkerIcon(estado) {
    const color = ESTADO_CONFIG[estado].color;

    return L.divIcon({
        className: 'custom-marker-wrapper',
        html: `<span class="custom-marker" style="background-color:${color}"></span>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9]
    });
}

function setMarkerDetailImage(luminaria) {
    const imageUrl = resolveImageUrl(luminaria.imagen_ruta);

    if (imageUrl) {
        detalleImagen.src = imageUrl;
        detalleImagen.alt = `Foto de la luminaria ${luminaria.id}`;
        detalleImagen.classList.remove('hidden');
        detalleImagenIcono.classList.add('hidden');
        detalleImagenTexto.classList.add('hidden');
        detalleImagenContenedor.classList.add('marker-detail-image--has-photo');
        return;
    }

    detalleImagen.src = '';
    detalleImagen.classList.add('hidden');
    detalleImagenIcono.classList.remove('hidden');
    detalleImagenTexto.classList.remove('hidden');
    detalleImagenTexto.textContent = 'Sin foto disponible';
    detalleImagenContenedor.classList.remove('marker-detail-image--has-photo');
}

function showMarkerDetail(luminaria) {
    const config = ESTADO_CONFIG[luminaria.estado];

    detalleEstadoBadge.textContent = config.label;
    detalleEstadoBadge.className = `status-badge ${config.className}`;
    detalleTitulo.textContent = `Luminaria #${luminaria.id}`;
    detalleLat.textContent = luminaria.lat.toFixed(6);
    detalleLng.textContent = luminaria.lng.toFixed(6);
    detalleUbicacion.textContent = luminaria.ubicacion;
    detalleDescripcion.textContent = luminaria.descripcion;
    setMarkerDetailImage(luminaria);

    detallePanel.classList.remove('hidden');
    detallePanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function hideMarkerDetail() {
    detallePanel.classList.add('hidden');
}

function setLegendActive(estado) {
    legendButtons.forEach((btn) => {
        const isActive = btn.dataset.estado === estado;
        btn.classList.toggle('legend-btn--active', isActive);
        btn.setAttribute('aria-pressed', String(isActive));
    });
}

function updateMapPlacementCursor() {
    const canPlace = reportModeActive && selectedEstado;
    mapContainer.classList.toggle('map-container--placing', canPlace);
}

function clearReportMarker() {
    if (reportMarker) {
        map.removeLayer(reportMarker);
        reportMarker = null;
    }
}

function resetLocationFields() {
    ubicacionInput.value = '';
    latitudInput.value = '';
    longitudInput.value = '';
}

async function reverseGeocode(lat, lng) {
    const fallback = `Zona CECYTEM (${lat.toFixed(5)}, ${lng.toFixed(5)})`;

    try {
        const url = new URL('https://nominatim.openstreetmap.org/reverse');
        url.searchParams.set('lat', lat);
        url.searchParams.set('lon', lng);
        url.searchParams.set('format', 'json');
        url.searchParams.set('accept-language', 'es');

        const response = await fetch(url.toString(), {
            headers: { Accept: 'application/json' }
        });

        if (!response.ok) {
            return fallback;
        }

        const data = await response.json();
        return data.display_name || fallback;
    } catch {
        return fallback;
    }
}

function placeReportMarker(latlng, estado) {
    clearReportMarker();

    reportMarker = L.marker(latlng, {
        icon: createMarkerIcon(estado),
        zIndexOffset: 1000
    }).addTo(map);

    latitudInput.value = latlng.lat.toFixed(6);
    longitudInput.value = latlng.lng.toFixed(6);
    estadoHiddenInput.value = estado;
    ubicacionInput.value = 'Obteniendo ubicación…';

    reverseGeocode(latlng.lat, latlng.lng).then((address) => {
        if (reportMarker) {
            ubicacionInput.value = address;
        }
    });
}

function enableReportMode() {
    reportModeActive = true;
    document.body.classList.add('report-panel-open');
    reportFormPanel.classList.add('open');
    reportFormPanel.setAttribute('aria-hidden', 'false');
    mapLegend.classList.add('map-legend--report-mode');
    reportModeHint.classList.remove('hidden');

    legendButtons.forEach((btn) => {
        btn.disabled = false;
    });

    updateMapPlacementCursor();
    map.fitBounds(MAP_BOUNDS, { padding: [30, 30] });
    refreshMapSize();
}

function disableReportMode() {
    reportModeActive = false;
    selectedEstado = null;
    document.body.classList.remove('report-panel-open');
    reportFormPanel.classList.remove('open');
    reportFormPanel.setAttribute('aria-hidden', 'true');
    mapLegend.classList.remove('map-legend--report-mode');
    reportModeHint.classList.add('hidden');

    legendButtons.forEach((btn) => {
        btn.disabled = true;
        btn.classList.remove('legend-btn--active');
        btn.setAttribute('aria-pressed', 'false');
    });

    clearReportMarker();
    resetLocationFields();
    estadoHiddenInput.value = '';
    clearFormFieldErrors();
    updateMapPlacementCursor();
    formSuccessMessage.textContent = '';
    formSuccessMessage.classList.remove('visible', 'error');
    refreshMapSize();
}

function renderMapMarkers() {
    if (!markersLayer) {
        return;
    }

    markersLayer.clearLayers();

    luminarias.forEach((luminaria) => {
        const marker = L.marker([luminaria.lat, luminaria.lng], {
            icon: createMarkerIcon(luminaria.estado)
        });

        marker.on('click', () => {
            if (reportModeActive && selectedEstado) {
                return;
            }
            showMarkerDetail(luminaria);
        });

        marker.addTo(markersLayer);
    });
}

function initMap() {
    map = L.map('map', {
        maxBounds: MAP_BOUNDS,
        maxBoundsViscosity: 1.0,
        minZoom: 16,
        maxZoom: 19
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    L.rectangle(MAP_BOUNDS, {
        color: '#2563eb',
        weight: 2,
        fillColor: '#2563eb',
        fillOpacity: 0.06,
        dashArray: '6 4'
    }).addTo(map);

    map.fitBounds(MAP_BOUNDS, { padding: [30, 30] });

    markersLayer = L.layerGroup().addTo(map);
    renderMapMarkers();

    map.on('click', (event) => {
        if (!reportModeActive || !selectedEstado) {
            return;
        }

        if (!MAP_BOUNDS.contains(event.latlng)) {
            formSuccessMessage.textContent = 'Solo puedes colocar punteros dentro de la zona CECYTEM.';
            formSuccessMessage.classList.add('visible', 'error');
            return;
        }

        formSuccessMessage.textContent = '';
        formSuccessMessage.classList.remove('visible', 'error');
        placeReportMarker(event.latlng, selectedEstado);
    });
}

async function loadLuminarias() {
    try {
        const data = await CecyLumenApi.getLuminarias();
        if (Array.isArray(data.luminarias) && data.luminarias.length > 0) {
            luminarias = data.luminarias;
        } else {
            luminarias = FALLBACK_LUMINARIAS.slice();
        }
    } catch (_error) {
        luminarias = FALLBACK_LUMINARIAS.slice();
    }

    updateZoneSummary();
    renderMapMarkers();
}

function initReportPanel() {
    openReportFormBtn.addEventListener('click', enableReportMode);
    closeReportFormBtn.addEventListener('click', disableReportMode);
    cancelReportFormBtn.addEventListener('click', disableReportMode);

    legendButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
            if (!reportModeActive) {
                return;
            }

            selectedEstado = btn.dataset.estado;
            setLegendActive(selectedEstado);
            updateMapPlacementCursor();

            if (reportMarker) {
                reportMarker.setIcon(createMarkerIcon(selectedEstado));
                estadoHiddenInput.value = selectedEstado;
            }
        });
    });
}

function setReportSubmitting(isSubmitting) {
    isSubmittingReport = isSubmitting;
    submitReportBtn.disabled = isSubmitting;
    submitReportBtn.innerHTML = isSubmitting
        ? '<i class="fa-solid fa-spinner fa-spin"></i> Enviando...'
        : '<i class="fa-solid fa-paper-plane"></i> Enviar reporte';
}

function initForm() {
    imagenInput.addEventListener('change', () => {
        const file = imagenInput.files[0];
        uploadLabel.textContent = file
            ? `Archivo seleccionado: ${file.name}`
            : 'Haz clic para subir una foto de la luminaria';
    });

    reportForm.addEventListener('submit', async (event) => {
        event.preventDefault();

        if (isSubmittingReport) {
            return;
        }

        formSuccessMessage.textContent = '';
        formSuccessMessage.classList.remove('visible', 'error');
        clearFormFieldErrors();

        const ubicacion = ubicacionInput.value.trim();
        const descripcion = descripcionInput.value.trim();
        const estado = estadoHiddenInput.value;
        const latitud = latitudInput.value;
        const longitud = longitudInput.value;

        if (!selectedEstado || !estado) {
            formSuccessMessage.textContent = 'Selecciona un estado en el formulario de reporte.';
            formSuccessMessage.classList.add('visible', 'error');
            return;
        }

        if (!ubicacion || !latitud || !longitud || !reportMarker) {
            setFieldError(ubicacionInput, true);
            formSuccessMessage.textContent = 'Coloca un puntero en el mapa para indicar la ubicación.';
            formSuccessMessage.classList.add('visible', 'error');
            return;
        }

        if (!descripcion || descripcion.length < 10) {
            setFieldError(descripcionInput, true);
            formSuccessMessage.textContent = 'Describe los detalles de la luminaria (mínimo 10 caracteres).';
            formSuccessMessage.classList.add('visible', 'error');
            descripcionInput.focus();
            return;
        }

        const payload = new FormData();
        payload.append('ubicacion', ubicacion);
        payload.append('descripcion', descripcion);
        payload.append('estado', estado);
        payload.append('latitud', latitud);
        payload.append('longitud', longitud);

        const imageFile = imagenInput.files[0];
        if (imageFile) {
            payload.append('imagen', imageFile, imageFile.name);
        }

        setReportSubmitting(true);

        try {
            const data = await CecyLumenApi.submitReporte(payload);
            formSuccessMessage.textContent = data.message || '¡Reporte enviado correctamente!';
            formSuccessMessage.classList.add('visible');
            formSuccessMessage.classList.remove('error');

            setTimeout(() => {
                reportForm.reset();
                imagenInput.value = '';
                uploadLabel.textContent = 'Haz clic para subir una foto de la luminaria';
                disableReportMode();
            }, 2000);
        } catch (error) {
            formSuccessMessage.textContent = error.message || 'No se pudo enviar el reporte.';
            formSuccessMessage.classList.add('visible', 'error');
        } finally {
            setReportSubmitting(false);
        }
    });

    descripcionInput.addEventListener('input', () => {
        if (descripcionInput.value.trim().length >= 10) {
            setFieldError(descripcionInput, false);
        }
    });
}

cerrarDetalleBtn.addEventListener('click', hideMarkerDetail);

document.addEventListener('DOMContentLoaded', () => {
    initMap();
    initReportPanel();
    initForm();
    loadLuminarias();
});
