
(function () {
    'use strict';

    const form = document.getElementById('loginForm');
    const notice = document.getElementById('loginNotice');
    const errorMsg = document.getElementById('errorMsg');
    const submitButton = form.querySelector('button[type="submit"]');

    function showError(message) {
        errorMsg.textContent = message;
        errorMsg.style.display = 'block';
    }

    function showSession(user) {
        const roles = (user.roles || []).map(
            role => role.replace(/^ROLE_/, '')
        );

        notice.hidden = false;
        notice.textContent =
            'Successfully signed in as ' + user.email +
            ' | Role: ' + roles.join(', ');

        form.style.display = 'none';

        const logoutButton = document.createElement('button');

        logoutButton.type = 'button';
        logoutButton.textContent = 'Log out';
        logoutButton.className = 'btn-p';
        logoutButton.style.marginTop = '12px';

        logoutButton.addEventListener('click', async function () {
            logoutButton.disabled = true;

            try {
                await SKApi.Auth.logout();
                window.location.reload();
            } catch (error) {
                logoutButton.disabled = false;
                window.alert(error.message);
            }
        });

        notice.appendChild(document.createElement('br'));
        notice.appendChild(logoutButton);
    }

    async function initialize() {
        submitButton.disabled = true;

        try {
            const user = await SKApi.Auth.current();

            if (user) {
                showSession(user);
            }
        } catch (error) {
            showError(error.message);
        } finally {
            submitButton.disabled = false;
        }
    }

    form.addEventListener('submit', async function (event) {
        event.preventDefault();

        const email = document.getElementById('username').value;
        const password = document.getElementById('password').value;

        errorMsg.style.display = 'none';
        submitButton.disabled = true;
        submitButton.textContent = 'Signing in...';

        try {
            const user = await SKApi.Auth.login(email, password);

            if (!user) {
                throw new Error('Unable to verify your session.');
            }

            form.reset();
            showSession(user);

        } catch (error) {
            showError(
                error.status === 401
                    ? 'Incorrect email or password.'
                    : error.message
            );
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = 'Log in';
        }
    });

    initialize();

})();
