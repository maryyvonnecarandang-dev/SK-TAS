
(function () {
    'use strict';

    const $ = id => document.getElementById(id);

    const id = new URLSearchParams(
        window.location.search
    ).get('id');

    const form = $('feedbackForm');

    let user = null;
    let roles = [];
    let busy = false;
    let ready = false;
    let submitted = false;

    function hasRole(role) {
        return roles.includes(role);
    }

    function element(tag, text = '', className = '') {
        const node = document.createElement(tag);

        node.textContent = text;

        if (className) node.className = className;

        return node;
    }

    function peso(value) {
        return new Intl.NumberFormat('en-PH', {
            style: 'currency',
            currency: 'PHP'
        }).format(Number(value));
    }

    function notify(message, type = '') {
        $('pageMessage').textContent = message;
        $('pageMessage').className = 'message ' + type;
    }

    function syncControls() {
        $('feedbackFields').disabled =
            !ready ||
            busy ||
            submitted ||
            !hasRole('RESIDENT');

        $('refresh').disabled = busy;
        $('signOut').disabled = busy;
    }

    async function run(task) {
        if (busy) return;

        busy = true;
        syncControls();

        try {
            await task();

        } catch (error) {
            if (error.status === 401) {
                window.location.replace('Login.html');

            } else {
                notify(
                    error.message || 'Unable to retrieve project data.',
                    'error'
                );
            }

        } finally {
            busy = false;
            syncControls();
        }
    }

    function renderProject(project, budget) {
        $('projectNumber').textContent =
            'Project #' + project.projectId;

        $('projectName').textContent =
            project.projectName;

        $('projectStatus').textContent =
            project.status;

        $('projectDescription').textContent =
            project.description || 'No description provided.';

        $('allocatedBudget').textContent =
            peso(budget.allocatedBudget);

        $('totalSpent').textContent =
            peso(budget.totalExpenses);

        $('remainingBudget').textContent =
            peso(budget.remainingBudget);

        const percent =
            Number(budget.utilizationPercentage);

        $('budgetFill').style.width =
            Math.max(0, Math.min(100, percent)) + '%';

        $('utilization').textContent =
            percent.toFixed(2) + '% of allocated budget used';

        document.title =
            project.projectName + ' | SK-TAS';
    }

    async function renderExpenses(expenses) {
        const list = $('expenseList');

        list.replaceChildren();

        if (!expenses.length) {
            list.textContent =
                'No recorded expenditures yet.';
            return;
        }

        for (const expense of expenses) {
            const card = element('article', '', 'record');

            card.append(
                element(
                    'small',
                    'Expense #' + expense.expenseId,
                    'muted'
                ),
                element('h3', expense.expenseName),
                element('strong', peso(expense.amount)),
                element('p', expense.description || 'No description.'),
                element(
                    'small',
                    'Expense date: ' + expense.expenseDate,
                    'muted'
                )
            );

            list.appendChild(card);
            const publicBox = element('div', '', 'muted');
            card.appendChild(publicBox);
            try {
                const ids = await SKApi.request('/public-receipts/expense/' + encodeURIComponent(expense.expenseId));
                if (!Array.isArray(ids)) throw new Error('Invalid public receipt list');
                if (!ids.length) {
                    publicBox.textContent = 'No public receipt published.';
                } else {
                    publicBox.appendChild(element('p', 'Approved public receipt copies'));
                    ids.forEach((receiptId, index) => {
                        const link = element('a', 'View public receipt ' + (index + 1));
                        link.href = '/api/public-receipts/' + encodeURIComponent(receiptId) + '/view';
                        link.target = '_blank';
                        link.rel = 'noopener noreferrer';
                        const row = element('p');
                        row.appendChild(link);
                        publicBox.appendChild(row);
                    });
                }
            } catch (error) {
                publicBox.textContent = 'Public receipt status unavailable. Refresh to retry.';
            }
        }
    }

    function renderSummary(summary) {
        $('feedbackCount').textContent =
            summary.feedbackCount +
            (summary.feedbackCount === 1 ? ' rating' : ' ratings');

        $('averageRating').textContent =
            summary.averageRating == null
                ? 'No ratings yet'
                : Number(summary.averageRating).toFixed(2) + ' / 5';
    }

    function feedbackCard(feedback) {
        const card = element('article', '', 'record');

        card.append(
            element(
                'strong',
                'Rating: ' + feedback.rating + ' / 5'
            ),
            element(
                'p',
                feedback.comment || 'No comment provided.'
            ),
            element(
                'small',
                feedback.createdAt
                    ? String(feedback.createdAt).replace('T', ' ')
                    : '',
                'muted'
            )
        );

        return card;
    }

    // Check whether the resident has already submitted feedback.
    async function loadMyFeedback() {
        const mine = $('myFeedback');
        const notice = $('feedbackNotice');

        mine.hidden = true;
        mine.replaceChildren();

        form.hidden = true;
        submitted = false;

        if (!user) {
            notice.textContent =
                'Log in as a resident to submit feedback.';
            return;
        }

        if (!hasRole('RESIDENT')) {
            notice.textContent =
                'Only resident accounts may submit feedback.';
            return;
        }

        try {
            const feedback =
                await SKApi.request(
                    '/feedback/project/' +
                    encodeURIComponent(id) +
                    '/me'
                );

            if (!feedback) {
                throw new Error(
                    'Unable to verify your feedback status.'
                );
            }

            submitted = true;

            notice.textContent =
                'You have already submitted feedback for this project.';

            mine.appendChild(
                feedbackCard(feedback)
            );

            mine.hidden = false;

        } catch (error) {
            if (error.status !== 404) throw error;

            notice.textContent =
                'Rate this project and optionally leave a comment.';

            form.hidden = false;
        }
    }

    // Individual comments are available only to permitted officers.
    async function loadOfficerFeedback() {
        const panel = $('privateFeedbackPanel');
        const list = $('privateFeedbackList');

        panel.hidden = true;
        list.replaceChildren();

        if (
            !hasRole('CHAIRPERSON') &&
            !hasRole('SECRETARY')
        ) {
            return;
        }

        const feedback =
            await SKApi.request(
                '/feedback/project/' +
                encodeURIComponent(id)
            );

        if (!feedback.length) {
            list.textContent = 'No feedback submitted yet.';

        } else {
            feedback.forEach(record => {
                list.appendChild(
                    feedbackCard(record)
                );
            });
        }

        panel.hidden = false;
    }

    async function loadRecords() {
        ready = false;

        $('projectContent').hidden = true;
        $('privateFeedbackPanel').hidden = true;
        $('privateFeedbackList').replaceChildren();
        $('myFeedback').replaceChildren();

        user = await SKApi.Auth.current();

        roles = user
            ? (user.roles || []).map(
                role => role.replace(/^ROLE_/, '')
            )
            : [];

        $('authLink').hidden = Boolean(user);
        $('signOut').hidden = !user;

        if (!id || !/^[1-9]\d*$/.test(id)) {
            throw new Error(
                'No valid project selected. Return to the public portal.'
            );
        }

        const projectId = encodeURIComponent(id);

        const [project, budget, expenses, summary] =
            await Promise.all([
                SKApi.request('/projects/' + projectId),
                SKApi.request('/budgets/project/' + projectId),
                SKApi.request('/expenses/project/' + projectId),
                SKApi.request(
                    '/feedback/project/' + projectId + '/summary'
                )
            ]);

        renderProject(project, budget);
        await renderExpenses(expenses);
        renderSummary(summary);

        await loadMyFeedback();
        await loadOfficerFeedback();

        ready = true;

        $('projectContent').hidden = false;
    }

    // Submit feedback using the Java backend.
    form.addEventListener('submit', function (event) {
        event.preventDefault();

        if (
            busy ||
            !ready ||
            submitted ||
            !hasRole('RESIDENT')
        ) {
            return;
        }

        const rating = Number($('rating').value);
        const comment = $('comment').value.trim();

        if (
            !Number.isInteger(rating) ||
            rating < 1 ||
            rating > 5 ||
            comment.length > 1000
        ) {
            notify(
                'Choose a rating from 1 to 5 and a valid comment.',
                'error'
            );

            return;
        }

        run(async function () {
            const path =
                '/feedback/project/' +
                encodeURIComponent(id);

            try {
                await SKApi.request(path, {
                    method: 'POST',

                    headers: {
                        'Content-Type': 'application/json'
                    },

                    body: JSON.stringify({
                        rating,
                        comment
                    })
                });

            } catch (error) {
                if (error.status === 409) {
                    submitted = true;

                    await loadRecords();

                    notify(
                        'You have already submitted feedback for this project.',
                        'error'
                    );

                    return;
                }

                throw error;
            }

            submitted = true;

            form.reset();
            form.hidden = true;

            try {
                await loadRecords();

                notify(
                    'Thank you! Your feedback was submitted successfully.',
                    'success'
                );

            } catch (error) {
                if (error.status === 401) throw error;

                notify(
                    'Feedback saved. Refresh the page to retrieve the updated records.',
                    'error'
                );
            }
        });
    });

    $('refresh').addEventListener('click', function () {
        run(async function () {
            await loadRecords();

            notify('Project records refreshed.');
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

        notify('Project details loaded successfully.');
    });

})();
