/**
 * Atención al cliente — formularios de soporte con modal y carga de imagen.
 */

const REPORT_TYPES = {
    problema_sitio_web: {
        title: 'Problema con el sitio web',
        subtitle: 'Cuéntanos qué bug o fallo encontraste en la plataforma.',
        placeholder: 'Ej. El mapa no carga, un botón no responde, aparece un error al enviar el reporte, la página se congela...',
        imageRequired: true
    },
    informacion_falsa: {
        title: 'Información falsa o falta de actualización',
        subtitle: 'Indica qué dato del mapa o del censo está incorrecto.',
        placeholder: 'Ej. Una luminaria aparece en verde pero está apagada, la ubicación no coincide, falta actualizar un reporte...',
        imageRequired: false
    },
    otro: {
        title: 'Otro',
        subtitle: 'Comparte cualquier comentario o situación que debamos revisar.',
        placeholder: 'Ej. Sugerencia de mejora, duda sobre el censo, problema que no encaja en las otras categorías...',
        imageRequired: false
    }
};

let activeReportType = null;
let selectedImageFile = null;

const issueButtons = document.querySelectorAll('[data-report-type]');
const supportModal = document.getElementById('supportModal');
const supportModalBackdrop = document.getElementById('supportModalBackdrop');
const supportForm = document.getElementById('supportForm');
const supportModalTitle = document.getElementById('supportModalTitle');
const supportModalSubtitle = document.getElementById('supportModalSubtitle');
const supportDescripcion = document.getElementById('supportDescripcion');
const supportImagen = document.getElementById('supportImagen');
const supportUploadLabel = document.getElementById('supportUploadLabel');
const supportImageRequired = document.getElementById('supportImageRequired');
const supportImageOptional = document.getElementById('supportImageOptional');
const supportImagePreview = document.getElementById('supportImagePreview');
const supportPreviewImg = document.getElementById('supportPreviewImg');
const removeSupportImageBtn = document.getElementById('removeSupportImage');
const supportFormMessage = document.getElementById('supportFormMessage');
const closeSupportModalBtn = document.getElementById('closeSupportModal');
const cancelSupportFormBtn = document.getElementById('cancelSupportForm');

function setFieldError(field, hasError) {
    const wrapper = field.closest('.form-field');
    if (wrapper) {
        wrapper.classList.toggle('form-field--error', hasError);
    }
}

function clearFormErrors() {
    supportForm.querySelectorAll('.form-field--error').forEach((field) => {
        field.classList.remove('form-field--error');
    });
}

function resetImageSelection() {
    selectedImageFile = null;
    supportImagen.value = '';
    supportUploadLabel.textContent = 'Haz clic para subir una captura o foto';
    supportImagePreview.classList.add('hidden');
    supportPreviewImg.src = '';
}

function openSupportModal(type) {
    const config = REPORT_TYPES[type];
    if (!config) {
        return;
    }

    activeReportType = type;
    clearFormErrors();
    supportForm.reset();
    resetImageSelection();
    supportFormMessage.textContent = '';
    supportFormMessage.classList.remove('visible', 'error');

    supportModalTitle.textContent = config.title;
    supportModalSubtitle.textContent = config.subtitle;
    supportDescripcion.placeholder = config.placeholder;

    if (config.imageRequired) {
        supportImageRequired.classList.remove('hidden');
        supportImageOptional.classList.add('hidden');
        supportImagen.required = true;
    } else {
        supportImageRequired.classList.add('hidden');
        supportImageOptional.classList.remove('hidden');
        supportImagen.required = false;
    }

    document.body.classList.add('support-modal-open');
    supportModal.classList.add('open');
    supportModalBackdrop.classList.add('open');
    supportModal.setAttribute('aria-hidden', 'false');
    supportModalBackdrop.setAttribute('aria-hidden', 'false');
    supportDescripcion.focus();
}

function closeSupportModal() {
    activeReportType = null;
    document.body.classList.remove('support-modal-open');
    supportModal.classList.remove('open');
    supportModalBackdrop.classList.remove('open');
    supportModal.setAttribute('aria-hidden', 'true');
    supportModalBackdrop.setAttribute('aria-hidden', 'true');
    supportForm.reset();
    resetImageSelection();
    clearFormErrors();
    supportFormMessage.textContent = '';
    supportFormMessage.classList.remove('visible', 'error');
}

function showImagePreview(file) {
    const reader = new FileReader();

    reader.onload = (event) => {
        supportPreviewImg.src = event.target.result;
        supportImagePreview.classList.remove('hidden');
    };

    reader.readAsDataURL(file);
}

function handleImageSelect(file) {
    if (!file) {
        resetImageSelection();
        return;
    }

    if (!file.type.startsWith('image/')) {
        supportFormMessage.textContent = 'Solo se permiten archivos de imagen (JPG, PNG, WEBP, etc.).';
        supportFormMessage.classList.add('visible', 'error');
        resetImageSelection();
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        supportFormMessage.textContent = 'La imagen no debe superar 5 MB.';
        supportFormMessage.classList.add('visible', 'error');
        resetImageSelection();
        return;
    }

    selectedImageFile = file;
    supportUploadLabel.textContent = `Archivo seleccionado: ${file.name}`;
    supportFormMessage.textContent = '';
    supportFormMessage.classList.remove('visible', 'error');
    setFieldError(supportImagen, false);
    showImagePreview(file);
}

issueButtons.forEach((button) => {
    button.addEventListener('click', () => {
        openSupportModal(button.dataset.reportType);
    });
});

closeSupportModalBtn.addEventListener('click', closeSupportModal);
cancelSupportFormBtn.addEventListener('click', closeSupportModal);
supportModalBackdrop.addEventListener('click', closeSupportModal);

supportImagen.addEventListener('change', () => {
    handleImageSelect(supportImagen.files[0] || null);
});

removeSupportImageBtn.addEventListener('click', () => {
    resetImageSelection();
});

supportDescripcion.addEventListener('input', () => {
    if (supportDescripcion.value.trim().length >= 10) {
        setFieldError(supportDescripcion, false);
    }
});

supportForm.addEventListener('submit', (event) => {
    event.preventDefault();
    clearFormErrors();
    supportFormMessage.textContent = '';
    supportFormMessage.classList.remove('visible', 'error');

    const config = REPORT_TYPES[activeReportType];
    const descripcion = supportDescripcion.value.trim();

    if (!config) {
        return;
    }

    if (!descripcion || descripcion.length < 10) {
        setFieldError(supportDescripcion, true);
        supportFormMessage.textContent = 'Describe el problema con al menos 10 caracteres.';
        supportFormMessage.classList.add('visible', 'error');
        supportDescripcion.focus();
        return;
    }

    if (config.imageRequired && !selectedImageFile) {
        setFieldError(supportImagen, true);
        supportFormMessage.textContent = 'Debes adjuntar una imagen que muestre el problema del sitio web.';
        supportFormMessage.classList.add('visible', 'error');
        return;
    }

    const payload = new FormData();
    payload.append('tipo_reporte', activeReportType);
    payload.append('descripcion', descripcion);
    if (selectedImageFile) {
        payload.append('imagen', selectedImageFile, selectedImageFile.name);
    }

    const submitBtn = supportForm.querySelector('.btn-submit');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Enviando...';

    CecyLumenApi.submitSoporte(payload)
        .then((data) => {
            supportFormMessage.textContent = data.message || '¡Reporte enviado! Nuestro equipo lo revisará pronto.';
            supportFormMessage.classList.add('visible');
            supportFormMessage.classList.remove('error');
            setTimeout(closeSupportModal, 2200);
        })
        .catch((error) => {
            supportFormMessage.textContent = error.message || 'No se pudo enviar el reporte.';
            supportFormMessage.classList.add('visible', 'error');
        })
        .finally(() => {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Enviar reporte';
        });
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && supportModal.classList.contains('open')) {
        closeSupportModal();
    }
});
