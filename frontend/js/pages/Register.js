
(function () {
    'use strict';

    const form = document.getElementById('regForm');
    const message = document.getElementById('registerMessage');
    const submitButton = form.querySelector('button[type="submit"]');

    const fields = [
        'name',
        'username',
        'password',
        'confirm'
    ];

    function showMessage(text, success) {
        message.hidden = false;
        message.textContent = text;
        message.style.color = success ? '#15803d' : '#B3261E';
    }

    function showFieldError(field, error) {
        const element = document.getElementById('e-' + field);

        if (element) {
            element.textContent = error;
        }

        form.elements[field].style.borderColor =
            error ? '#B3261E' : '#C7CEDD';
    }

    form.addEventListener('submit', async function (event) {
        event.preventDefault();

        message.hidden = true;

        fields.forEach(field => showFieldError(field, ''));

        const fullName = form.elements.name.value.trim();
        const email = form.elements.username.value.trim();
        const password = form.elements.password.value;
        const confirm = form.elements.confirm.value;

        const errors = {};

        if (!fullName || fullName.length > 150) {
            errors.name = 'Enter a valid full name.';
        }

        if (
            !email ||
            email.length > 254 ||
            !form.elements.username.validity.valid
        ) {
            errors.username = 'Enter a valid email address.';
        }

        if (Array.from(password).length < 15) {
            errors.password =
                'Password must contain at least 15 characters.';
        }

        if (new TextEncoder().encode(password).length > 72) {
            errors.password =
                'Password exceeds the allowed 72-byte limit.';
        }

        if (password !== confirm) {
            errors.confirm = 'Passwords do not match.';
        }

        if (Object.keys(errors).length > 0) {
            Object.entries(errors).forEach(
                ([field, error]) => showFieldError(field, error)
            );

            showMessage(
                'Please correct the highlighted fields.',
                false
            );

            return;
        }

        submitButton.disabled = true;
        submitButton.textContent = 'Creating account...';

        try {
            await SKApi.Auth.register(
                fullName,
                email,
                password
            );

            form.reset();

            showMessage(
                'Account successfully created. You may now log in.',
                true
            );

            submitButton.textContent = 'Account created';

            const loginLink = document.createElement('a');

            loginLink.href = 'Login.html';
            loginLink.textContent = 'Continue to login';
            loginLink.style.display = 'block';
            loginLink.style.marginTop = '12px';

            message.appendChild(loginLink);

        } catch (error) {
            if (error.status === 409) {
                showFieldError(
                    'username',
                    'This email address is already registered.'
                );

                showMessage(
                    'Please use a different email address.',
                    false
                );

            } else {
                showMessage(error.message, false);
            }

            submitButton.disabled = false;
            submitButton.textContent = 'Create account';
        }
    });

})();
