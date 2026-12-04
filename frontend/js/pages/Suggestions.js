
(function () {
    'use strict';

    const $ = id => document.getElementById(id);

    const form = $('sForm');

    let user = null;
    let roles = [];
    let busy = false;
    let ready = false;

    function hasRole(role) {
        return roles.includes(role);
    }

    function element(tag, text = '', className = '') {
        const node = document.createElement(tag);
        node.textContent = text;
        if (className) node.className = className;
        return node;
    }

    function notify(message, type = '') {
        $('pageMessage').textContent = message;
        $('pageMessage').className = 'message ' + type;
    }

    function action(text, style, handler) {
        const button = element('button', text, style);

        button.type = 'button';
        button.dataset.action = 'true';

        button.addEventListener('click', handler);

        return button;
    }

    function syncControls() {
        $('suggestionFields').disabled =
            busy || !ready || !hasRole('RESIDENT');

        $('refresh').disabled = busy;
        $('signOut').disabled = busy;

        document.querySelectorAll('[data-action]')
            .forEach(button => {
                button.disabled =
                    busy ||
                    !ready ||
                    button.dataset.locked === 'true';
            });
    }

    function handleError(error) {
        if (error.status === 401) {
            window.location.replace('Login.html');
            return;
        }

        notify(
            error.message || 'Unable to complete the request.',
            'error'
        );
    }

    async function run(task) {
        if (busy) return;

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

    function jsonRequest(path, method, data) {
        return SKApi.request(path, {
            method,
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });
    }

    function renderAccount() {
        const resident = hasRole('RESIDENT');
        const chairperson = hasRole('CHAIRPERSON');

        $('authLink').hidden = Boolean(user);
        $('signOut').hidden = !user;

        $('dashboardLink').hidden = !roles.some(role =>
            [
                'CHAIRPERSON',
                'TREASURER',
                'SECRETARY',
                'KAGAWAD'
            ].includes(role)
        );

        $('minePanel').hidden = !resident;
        $('reviewPanel').hidden = !chairperson;

        form.hidden = !resident;

        const notice = $('authNotice');

        notice.replaceChildren();

        if (resident) {
            notice.appendChild(
                element('p', 'Signed in as ' + user.email, 'muted')
            );

        } else if (user) {
            notice.appendChild(
                element(
                    'p',
                    'Only registered residents may submit suggestions or vote.',
                    'muted'
                )
            );

        } else {
            const login = element('a', 'Log in');
            login.href = 'Login.html';

            const register = element('a', 'Create resident account');
            register.href = 'Register.html';

            notice.append(
                element('p', 'Log in as a resident to participate.'),
                login,
                element('p'),
                register
            );
        }
    }

    // Display suggestion details without rendering user HTML.
    function suggestionCard(suggestion, showReason = false) {
        const card = element('article', '', 'record');

        const status = element(
            'span',
            suggestion.status,
            'status'
        );

        if (
            ['PENDING', 'APPROVED', 'REJECTED']
                .includes(suggestion.status)
        ) {
            status.classList.add(suggestion.status);
        }

        card.append(
            element(
                'small',
                'Suggestion #' + suggestion.suggestionId,
                'muted'
            ),
            element('p'),
            status,
            element('h3', suggestion.title),
            element('p', suggestion.description)
        );

        if (
            showReason &&
            suggestion.status === 'REJECTED' &&
            suggestion.rejectionReason
        ) {
            card.appendChild(
                element(
                    'p',
                    'Rejection reason: ' +
                    suggestion.rejectionReason,
                    'muted'
                )
            );
        }

        return card;
    }

    async function loadApprovedSuggestions() {
        const suggestions =
            await SKApi.request('/suggestions');

        const records = await Promise.all(
            suggestions.map(async suggestion => {
                const path =
                    '/suggestions/' +
                    encodeURIComponent(suggestion.suggestionId) +
                    '/votes';

                const count = await SKApi.request(path);

                let voted = false;

                if (hasRole('RESIDENT')) {
                    const mine =
                        await SKApi.request(path + '/me');

                    voted = Boolean(mine.voted);
                }

                return {
                    suggestion,
                    voteCount: Number(count.voteCount),
                    voted
                };
            })
        );

        records.sort((a, b) =>
            b.voteCount - a.voteCount
        );

        const list = $('suggList');
        list.replaceChildren();

        if (!records.length) {
            list.textContent =
                'No approved suggestions yet.';
            return;
        }

        records.forEach(record => {
            const suggestion = record.suggestion;

            const card = suggestionCard(suggestion);

            card.appendChild(
                element(
                    'strong',
                    record.voteCount +
                    (record.voteCount === 1 ? ' vote' : ' votes')
                )
            );

            if (hasRole('RESIDENT')) {
                const actions =
                    element('div', '', 'actions');

                const vote = action(
                    record.voted ? 'Voted ✓' : 'Vote',
                    'primary',
                    () => castVote(suggestion.suggestionId)
                );

                vote.dataset.locked = String(record.voted);

                actions.appendChild(vote);
                card.appendChild(actions);
            }

            list.appendChild(card);
        });
    }

    // Retrieve only the authenticated resident's suggestions.
    async function loadMine() {
        const list = $('mineList');
        list.replaceChildren();

        if (!hasRole('RESIDENT')) return;

        const suggestions =
            await SKApi.request('/suggestions/mine');

        if (!suggestions.length) {
            list.textContent =
                'You have not submitted any suggestions.';
            return;
        }

        suggestions.forEach(suggestion => {
            list.appendChild(
                suggestionCard(suggestion, true)
            );
        });
    }

    // Chairperson review queue.
    async function loadReview() {
        const list = $('reviewList');
        list.replaceChildren();

        if (!hasRole('CHAIRPERSON')) return;

        const suggestions =
            await SKApi.request('/suggestions/review');

        if (!suggestions.length) {
            list.textContent = 'No suggestions to review.';
            return;
        }

        suggestions.forEach(suggestion => {
            const card = suggestionCard(suggestion, true);

            if (suggestion.status === 'PENDING') {
                const actions =
                    element('div', '', 'actions');

                actions.append(
                    action(
                        'Approve',
                        'primary',
                        () => reviewSuggestion(
                            suggestion,
                            'APPROVED'
                        )
                    ),
                    action(
                        'Reject',
                        'danger',
                        () => reviewSuggestion(
                            suggestion,
                            'REJECTED'
                        )
                    )
                );

                card.appendChild(actions);
            }

            list.appendChild(card);
        });
    }

    async function loadProjectLinks() {
        const projects =
            await SKApi.request('/projects');

        const list = $('projectLinks');

        list.replaceChildren();

        if (!projects.length) {
            list.textContent = 'No projects available.';
            return;
        }

        projects.forEach(project => {
            const link = element(
                'a',
                project.projectName,
                'project-link'
            );

            link.href =
                'Project-Detail-Resident.html?id=' +
                encodeURIComponent(project.projectId);

            list.appendChild(link);
        });
    }

    async function loadRecords() {
        ready = false;

        $('suggList').textContent = 'Loading suggestions...';
        $('mineList').replaceChildren();
        $('reviewList').replaceChildren();
        $('projectLinks').replaceChildren();

        user = await SKApi.Auth.current();

        roles = user
            ? (user.roles || []).map(
                role => role.replace(/^ROLE_/, '')
            )
            : [];

        renderAccount();

        await loadApprovedSuggestions();
        await loadMine();
        await loadReview();
        await loadProjectLinks();

        ready = true;
    }

    async function refreshAfterSave(message) {
        try {
            await loadRecords();

            notify(message, 'success');

        } catch (error) {
            if (error.status === 401) throw error;

            notify(
                message +
                ' Unable to refresh records. Click Refresh.',
                'error'
            );
        }
    }

    // Submit a new suggestion for Chairperson review.
    form.addEventListener('submit', function (event) {
        event.preventDefault();

        if (!ready || busy || !hasRole('RESIDENT')) return;

        const title = $('s-title').value.trim();
        const description = $('s-desc').value.trim();

        if (
            !title ||
            title.length > 150 ||
            !description ||
            description.length > 2000
        ) {
            notify('Enter a valid title and description.', 'error');
            return;
        }

        run(async function () {
            await jsonRequest(
                '/suggestions',
                'POST',
                { title, description }
            );

            form.reset();

            $('c-desc').textContent = '0 / 2000';

            await refreshAfterSave(
                'Suggestion submitted successfully. Awaiting Chairperson approval.'
            );
        });
    });

    // One vote per resident per approved suggestion.
    function castVote(id) {
        if (!ready || busy || !hasRole('RESIDENT')) return;

        run(async function () {
            try {
                await SKApi.request(
                    '/suggestions/' +
                    encodeURIComponent(id) +
                    '/votes',
                    { method: 'POST' }
                );

            } catch (error) {
                if (error.status === 409) {
                    await loadRecords();

                    notify(
                        'You have already voted on this suggestion.',
                        'error'
                    );

                    return;
                }

                throw error;
            }

            await refreshAfterSave(
                'Your vote was recorded successfully.'
            );
        });
    }

    // Approve or reject a pending suggestion.
    function reviewSuggestion(suggestion, status) {
        if (!ready || busy || !hasRole('CHAIRPERSON')) return;

        let rejectionReason = null;

        if (status === 'REJECTED') {
            rejectionReason = window.prompt(
                'Enter the reason for rejecting this suggestion.'
            );

            if (rejectionReason === null) return;

            rejectionReason = rejectionReason.trim();

            if (!rejectionReason || rejectionReason.length > 500) {
                notify(
                    'Enter a rejection reason of 1–500 characters.',
                    'error'
                );

                return;
            }

        } else if (!window.confirm(
            'Approve "' + suggestion.title + '"?'
        )) {
            return;
        }

        run(async function () {
            const path =
                '/suggestions/' +
                encodeURIComponent(suggestion.suggestionId) +
                '/review';

            try {
                await jsonRequest(path, 'PATCH', {
                    status,
                    rejectionReason
                });

            } catch (error) {
                if (error.status === 409) {
                    await loadRecords();

                    notify(
                        'This suggestion has already been reviewed.',
                        'error'
                    );

                    return;
                }

                throw error;
            }

            await refreshAfterSave(
                'Suggestion ' +
                status.toLowerCase() +
                ' successfully.'
            );
        });
    }

    $('s-desc').addEventListener('input', function () {
        $('c-desc').textContent =
            this.value.length + ' / 2000';
    });

    $('refresh').addEventListener('click', function () {
        run(async function () {
            await loadRecords();
            notify('Community records refreshed.');
        });
    });

    $('signOut').addEventListener('click', function () {
        run(async function () {
            await SKApi.Auth.logout();

            window.location.replace('Login.html');
        });
    });

    window.addEventListener('pageshow', function (event) {
        if (event.persisted) window.location.reload();
    });

    run(async function () {
        await loadRecords();

        notify('Community records loaded.');
    });

})();
