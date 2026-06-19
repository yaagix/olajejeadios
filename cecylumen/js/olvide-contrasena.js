const SHAKE_DURATION = 400;

const forgotForm = document.getElementById('forgotForm');
const emailInput = document.getElementById('email');
const btnSubmit = forgotForm.querySelector('.btn-login');
const loginContainer = document.querySelector('.login-container');
const formErrorMessage = document.getElementById('formErrorMessage');
const formSuccessMessage = document.getElementById('formSuccessMessage');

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
    btnSubmit.textContent = isLoading ? 'Enviando correo…' : 'Enviar enlace de recuperación';
}

forgotForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const email = emailInput.value.trim();
    if (!email) {
        showFormError('Ingresa tu correo electrónico.');
        return;
    }

    setLoading(true);
    formErrorMessage.classList.remove('visible');
    formSuccessMessage.classList.remove('visible');

    try {
        const data = await CecyLumenApi.forgotPassword({ email });
        showFormSuccess(data.message);
        forgotForm.querySelector('.input-group').classList.add('hidden');
        btnSubmit.classList.add('hidden');
    } catch (error) {
        showFormError(error.message || 'No se pudo enviar el correo. Verifica que el servidor API esté activo.');
    } finally {
        setLoading(false);
    }
});
