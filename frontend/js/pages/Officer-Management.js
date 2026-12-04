(function () {
    'use strict';

    const $ = id => document.getElementById(id);

    const form = $('officerForm');

    let authorized = false;
    let busy = false;
    let ready = false;

    const ROLE_NAMES = {
        TREASURER: 'Treasurer',
        SECRETARY: 'Secretary',
        KAGAWAD: 'Kagawad'
    };

    function element(tag, text = '', className = '') {
        const node = document.createElement(tag);
        node.textContent = text;

        if (className) {
            node.className = className;
        }

        return node;
    }

    function notify(message, type = '') {
        $('pageMessage').textContent = message;
        $('pageMessage').className = 'message ' + type;
    }

    function syncControls() {
        $('officerFields').disabled =
            !authorized || busy || !ready;

        $('refresh').disabled =
            !authorized || busy;

        $('officerList')
            .querySelectorAll('button')
            .forEach(button => {
                button.disabled =
                    !authorized || busy || !ready;
            });
    }

    function handleError(error) {
        if (error.status === 401) {
            window.location.replace('Login.html');
            return;
        }

        if (error.status === 403) {
            authorized = false;
            $('managementContent').hidden = true;

            notify('Chairperson access is required.', 'error');
            return;
        }

        notify(
            error.message || 'Unable to complete the request.',
            'error'
        );
    }

    async function run(task) {
        if (!authorized || busy) return;

        busy = true;
        syncControls();

        try {
            await task();

        } catch (error) {
            handleError(error);

        } finally {
            busy = false;
            syncControls();
        }
    }

    function request(path, method, data) {
        return SKApi.request(path, {
            method,
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });
    }

    async function loadOfficers() {
        ready = false;

        const list = $('officerList');

        list.textContent = 'Loading officer accounts...';
        $('officerCount').textContent = '—';

        const data = await SKApi.request('/officers');

        if (!Array.isArray(data)) {
            throw new Error('Invalid officer records received.');
        }

        const officers = data.filter(officer =>
            Object.hasOwn(ROLE_NAMES, officer.role)
        );

        list.replaceChildren();

        $('officerCount').textContent =
            officers.length +
            (officers.length === 1 ? ' officer' : ' officers');

        if (!officers.length) {
            list.textContent = 'No officer accounts yet.';
        }

        officers.forEach(officer => {
            const card = element('article', '', 'record');

            const enabled = officer.enabled === true;

            const status = element(
                'span',
                enabled ? 'ACTIVE' : 'DISABLED',
                'status ' + (enabled ? 'enabled' : 'disabled')
            );

            const button = element(
                'button',
                enabled ? 'Disable account' : 'Enable account',
                enabled ? 'danger' : 'primary'
            );

            button.type = 'button';

            button.addEventListener('click', function () {
                changeStatus(officer);
            });

            card.append(
                element(
                    'small',
                    'Officer #' + officer.userId,
                    'muted'
                ),

                element('h3', officer.fullName),

                status,

                element('p', officer.email),

                element(
                    'p',
                    'Role: ' + ROLE_NAMES[officer.role]
                ),

                button
            );

            list.appendChild(card);
        });

        ready = true;
        syncControls();
    }

    async function refreshAfterSave(message) {
        try {
            await loadOfficers();
            notify(message, 'success');

        } catch (error) {
            if (
                error.status === 401 ||
                error.status === 403
            ) {
                throw error;
            }

            notify(
                message + ' Refresh records before continuing.',
                'error'
            );
        }
    }

    form.addEventListener('submit', function (event) {
        event.preventDefault();

        if (!authorized || !ready || busy) return;

        const fullName = $('fullName').value.trim();
        const email = $('email').value.trim();
        const password = $('password').value;
        const confirm = $('confirm').value;
        const role = $('role').value;

        if (!fullName || fullName.length > 150) {
            notify('Enter a valid full name.', 'error');
            return;
        }

        if (
            !email ||
            email.length > 254 ||
            !$('email').validity.valid
        ) {
            notify('Enter a valid email address.', 'error');
            return;
        }

        if (!Object.hasOwn(ROLE_NAMES, role)) {
            notify('Select a valid officer role.', 'error');
            return;
        }

        if (Array.from(password).length < 15) {
            notify(
                'Password must contain at least 15 characters.',
                'error'
            );
            return;
        }

        if (new TextEncoder().encode(password).length > 72) {
            notify(
                'Password exceeds the allowed 72-byte limit.',
                'error'
            );
            return;
        }

        if (password !== confirm) {
            notify('Passwords do not match.', 'error');
            return;
        }

        run(async function () {
            notify('Creating officer account...');

            try {
                await request('/officers', 'POST', {
                    fullName,
                    email,
                    password,
                    role
                });

            } catch (error) {
                if (error.status === 409) {
                    notify(
                        'This account conflicts with an existing record. Check the email address.',
                        'error'
                    );
                    return;
                }

                throw error;
            }

            form.reset();

            await refreshAfterSave(
                'Officer account created successfully.'
            );
        });
    });

    function changeStatus(officer) {
        if (!authorized || !ready || busy) return;

        const enabled = !officer.enabled;

        const confirmed = window.confirm(
            (enabled ? 'Enable ' : 'Disable ') +
            officer.fullName + '?' +
            (enabled ? '' : ' Existing sessions will be invalidated.')
        );

        if (!confirmed) return;

        run(async function () {
            await request(
                '/officers/' +
                encodeURIComponent(officer.userId) +
                '/status',

                'PATCH',

                { enabled }
            );

            await refreshAfterSave(
                enabled
                    ? 'Officer account enabled successfully.'
                    : 'Officer account disabled successfully.'
            );
        });
    }

    $('refresh').addEventListener('click', function () {
        run(async function () {
            await loadOfficers();
            notify('Officer records refreshed.');
        });
    });

    async function initialize() {
        try {
            const user = await SKApi.Auth.current();

            if (!user) {
                window.location.replace('Login.html');
                return;
            }

            const roles = (user.roles || []).map(
                role => role.replace(/^ROLE_/, '')
            );

            if (!roles.includes('CHAIRPERSON')) {
                notify('Chairperson access is required.', 'error');
                return;
            }

            authorized = true;

            $('managementContent').hidden = false;

            await run(async function () {
                await loadOfficers();
                notify('Officer management is ready.');
            });

        } catch (error) {
            handleError(error);
        }
    }

    window.addEventListener('pageshow', function (event) {
        if (event.persisted) {
            window.location.reload();
        }
    });

    initialize();

})();
