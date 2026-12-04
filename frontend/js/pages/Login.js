(function () {
    'use strict';

    const form = document.getElementById('loginForm');

    const notice =
        document.getElementById('loginNotice');

    const errorMsg =
        document.getElementById('errorMsg');

    const submitButton =
        form.querySelector('button[type="submit"]');

    const OFFICER_ROLES = [
        'CHAIRPERSON',
        'TREASURER',
        'SECRETARY',
        'KAGAWAD'
    ];

    function getRoles(user) {
        return (user.roles || []).map(
            role => role.replace(/^ROLE_/, '')
        );
    }

    function isOfficer(user) {
        return getRoles(user).some(
            role => OFFICER_ROLES.includes(role)
        );
    }

    function showError(message) {
        errorMsg.textContent = message;
        errorMsg.style.display = 'block';
    }

    function redirectUser(user) {
        if (isOfficer(user)) {

            window.location.replace(
                'Officer-Dashboard.html'
            );

        } else {

            window.location.replace(
                'Main.html'
            );
        }
    }

    function showResidentSession(user) {
        notice.hidden = false;

        notice.textContent =
            'Signed in as ' +
            user.email +
            ' | Role: ' +
            getRoles(user).join(', ');

        form.style.display = 'none';

        const portalLink = document.createElement('a');

        portalLink.href = 'Main.html';
        portalLink.textContent = 'Go to public portal';
        portalLink.style.display = 'block';
        portalLink.style.marginTop = '12px';

        const logoutButton = document.createElement('button');

        logoutButton.type = 'button';
        logoutButton.textContent = 'Log out';
        logoutButton.style.cssText =
            'background:#12306B;' +
            'color:#FFFFFF;' +
            'border:0;' +
            'border-radius:8px;' +
            'padding:12px 18px;' +
            'margin-top:12px;' +
            'cursor:pointer;' +
            'font-weight:600;';

        logoutButton.addEventListener(
            'click',
            async function () {

                logoutButton.disabled = true;

                try {
                    await SKApi.Auth.logout();

                    window.location.replace('Login.html');

                } catch (error) {

                    logoutButton.disabled = false;

                    window.alert(error.message);
                }
            }
        );

        notice.appendChild(portalLink);
        notice.appendChild(logoutButton);
    }

    async function initialize() {
        submitButton.disabled = true;

        try {
            const user =
                await SKApi.Auth.current();

            if (!user) return;

            if (isOfficer(user)) {

                window.location.replace(
                    'Officer-Dashboard.html'
                );

            } else {

                showResidentSession(user);
            }

        } catch (error) {

            showError(error.message);

        } finally {

            submitButton.disabled = false;
        }
    }

    form.addEventListener(
        'submit',
        async function (event) {

            event.preventDefault();

            const email =
                document.getElementById('username').value;

            const password =
                document.getElementById('password').value;

            errorMsg.style.display = 'none';

            submitButton.disabled = true;

            submitButton.textContent = 'Signing in...';

            try {
                const user = await SKApi.Auth.login(
                    email,
                    password
                );

                if (!user) {
                    throw new Error(
                        'Unable to verify your session.'
                    );
                }

                form.reset();

                redirectUser(user);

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
        }
    );

    initialize();

})();
