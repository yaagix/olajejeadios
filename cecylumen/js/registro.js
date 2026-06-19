const SHAKE_DURATION = 400;

const registerForm = document.getElementById('registerForm');
const passwordInput = document.getElementById('password');
const confirmPasswordInput = document.getElementById('confirmPassword');
const btnRegister = registerForm.querySelector('.btn-login');
const loginContainer = document.querySelector('.login-container');
const formErrorMessage = document.getElementById('formErrorMessage');
const togglePasswordIcons = document.querySelectorAll('.toggle-password');

function togglePasswordVisibility(toggleElement) {
    const input = toggleElement.parentElement.querySelector('input');
    const type = input.getAttribute('type') === 'password' ? 'text' : 'password';
    input.setAttribute('type', type);
    toggleElement.classList.toggle('fa-eye');
    toggleElement.classList.toggle('fa-eye-slash');
}

function showFormError(message) {
    formErrorMessage.textContent = message;
    formErrorMessage.classList.add('visible');
    loginContainer.classList.add('shake');
    setTimeout(() => loginContainer.classList.remove('shake'), SHAKE_DURATION);
}

function hideFormError() {
    formErrorMessage.textContent = '';
    formErrorMessage.classList.remove('visible');
}

function setLoading(isLoading) {
    btnRegister.disabled = isLoading;
    btnRegister.textContent = isLoading ? 'Registrando...' : 'Registrarse';
}

togglePasswordIcons.forEach((icon) => {
    icon.addEventListener('click', () => togglePasswordVisibility(icon));
});

registerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideFormError();

    const fullname = document.getElementById('fullname').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    if (!fullname || !email || !password || !confirmPassword) {
        showFormError('Por favor, completa todos los campos.');
        return;
    }

    if (password.length < 6) {
        showFormError('La contraseña debe tener al menos 6 caracteres.');
        return;
    }

    if (password !== confirmPassword) {
        showFormError('Las contraseñas no coinciden.');
        return;
    }

    setLoading(true);

    try {
        await CecyLumenApi.register({
            nombre_completo: fullname,
            email,
            password
        });
        window.location.href = 'login.html';
    } catch (error) {
        showFormError(error.message || 'No se pudo completar el registro. ¿Está activo el servidor API?');
    } finally {
        setLoading(false);
    }
});
