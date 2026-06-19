const SHAKE_DURATION = 400;

const loginForm = document.getElementById('loginForm');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const btnLogin = loginForm.querySelector('.btn-login');
const loginContainer = document.querySelector('.login-container');
const formErrorMessage = document.getElementById('formErrorMessage');
const togglePasswordIcon = document.querySelector('.toggle-password');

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
    btnLogin.disabled = isLoading;
    btnLogin.textContent = isLoading ? 'Iniciando sesión...' : 'Iniciar Sesión';
}

togglePasswordIcon.addEventListener('click', () => togglePasswordVisibility(togglePasswordIcon));

loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    hideFormError();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
        showFormError('Por favor, completa todos los campos.');
        return;
    }

    setLoading(true);

    try {
        const data = await CecyLumenApi.login({ email, password });
        if (data.user) {
            sessionStorage.setItem('cecylumen_user', JSON.stringify(data.user));
        }
        window.location.href = 'dashboard.html';
    } catch (error) {
        showFormError(error.message || 'No se pudo iniciar sesión. ¿Está activo el servidor API?');
    } finally {
        setLoading(false);
    }
});
