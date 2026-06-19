const SHAKE_DURATION = 400;

const resetForm = document.getElementById('resetForm');
const resetLoading = document.getElementById('resetLoading');
const resetInvalid = document.getElementById('resetInvalid');
const invalidMessage = document.getElementById('invalidMessage');
const resetSubtitle = document.getElementById('resetSubtitle');
const passwordInput = document.getElementById('password');
const confirmPasswordInput = document.getElementById('confirmPassword');
const btnSubmit = resetForm.querySelector('.btn-login');
const loginContainer = document.querySelector('.login-container');
const formErrorMessage = document.getElementById('formErrorMessage');
const formSuccessMessage = document.getElementById('formSuccessMessage');
const togglePasswordIcons = document.querySelectorAll('.toggle-password');

const params = new URLSearchParams(window.location.search);
const resetToken = params.get('token');

function togglePasswordVisibility(toggleElement) {
    const input = toggleElement.parentElement.querySelector('input');
    const type = input.getAttribute('type') === 'password' ? 'text' : 'password';
    input.setAttribute('type', type);
    toggleElement.classList.toggle('fa-eye');
    toggleElement.classList.toggle('fa-eye-slash');
}

function showFormError(message) {
    formSuccessMessage.textContent = '';
    formSuccessMessage.classList.remove('visible');
    formErrorMessage.textContent = message;
    formErrorMessage.classList.add('visible');
    loginContainer.classList.add('shake');
    setTimeout(() => loginContainer.classList.remove('shake'), SHAKE_DURATION);
}

function showFormSuccess(message) {
    formErrorMessage.textContent = '';
    formErrorMessage.classList.remove('visible');
    formSuccessMessage.textContent = message;
    formSuccessMessage.classList.add('visible');
}

function setLoading(isLoading) {
    btnSubmit.disabled = isLoading;
    btnSubmit.textContent = isLoading ? 'Guardando…' : 'Guardar nueva contraseña';
}

function showInvalid(message) {
    resetLoading.classList.add('hidden');
    resetForm.classList.add('hidden');
    resetInvalid.classList.remove('hidden');
    invalidMessage.textContent = message;
}

function showResetForm(user) {
    resetLoading.classList.add('hidden');
    resetInvalid.classList.add('hidden');
    resetForm.classList.remove('hidden');
    resetSubtitle.textContent = `Cuenta: ${user.email}`;
}

togglePasswordIcons.forEach((icon) => {
    icon.addEventListener('click', () => togglePasswordVisibility(icon));
});

resetForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    if (password.length < 6) {
        showFormError('La contraseña debe tener al menos 6 caracteres.');
        return;
    }

    if (password !== confirmPassword) {
        showFormError('Las contraseñas no coinciden.');
        return;
    }

    setLoading(true);
    formErrorMessage.classList.remove('visible');

    try {
        const data = await CecyLumenApi.resetPassword({
            token: resetToken,
            password,
            confirmPassword
        });

        showFormSuccess(data.message);
        resetForm.querySelectorAll('.input-group').forEach((group) => group.classList.add('hidden'));
        btnSubmit.classList.add('hidden');
    } catch (error) {
        showFormError(error.message || 'No se pudo restablecer la contraseña.');
    } finally {
        setLoading(false);
    }
});

async function initResetPage() {
    if (!resetToken) {
        showInvalid('Falta el token de recuperación en el enlace.');
        return;
    }

    try {
        const data = await CecyLumenApi.verifyResetToken(resetToken);
        showResetForm(data);
    } catch (error) {
        showInvalid(error.message || 'El enlace expiró o ya fue utilizado.');
    }
}

initResetPage();
