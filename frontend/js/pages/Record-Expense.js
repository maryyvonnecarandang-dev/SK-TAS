
(function () {
    'use strict';

    const $ = id => document.getElementById(id);

    const form = $('expenseForm');
    const list = $('expenseList');

    let projects = [];
    let expenses = [];

    const receipts = new Map();
    const publicReceipts = new Map();

    let authorized = false;
    let canManage = false;
    let canPublish = false;
    let busy = false;
    let ready = false;
    let editingId = null;

    const VIEW_ROLES = [
        'CHAIRPERSON',
        'TREASURER',
        'SECRETARY'
    ];

    const ROLE_NAMES = {
        CHAIRPERSON: 'Chairperson',
        TREASURER: 'Treasurer',
        SECRETARY: 'Secretary'
    };

    const ALLOWED_TYPES = [
        'image/jpeg',
        'image/png',
        'application/pdf'
    ];

    const MAX_FILE_SIZE = 5 * 1024 * 1024;

    function peso(value) {
        return new Intl.NumberFormat('en-PH', {
            style: 'currency',
            currency: 'PHP'
        }).format(Number(value));
    }

    function cents(value) {
        return Math.round(Number(value) * 100);
    }

    function today() {
        const date = new Date();

        const year = date.getFullYear();

        const month = String(
            date.getMonth() + 1
        ).padStart(2, '0');

        const day = String(
            date.getDate()
        ).padStart(2, '0');

        return `${year}-${month}-${day}`;
    }

    function element(tag, text = '', className = '') {
        const node = document.createElement(tag);

        node.textContent = text;

        if (className) {
            node.className = className;
        }

        return node;
    }

    function button(text, style, handler) {
        const node = element(
            'button',
            text,
            'expense-button ' + style
        );

        node.type = 'button';
        node.addEventListener('click', handler);

        return node;
    }

    function notify(message, type = '') {
        const box = $('pageMessage');

        box.textContent = message;
        box.className = 'expense-message ' + type;
    }

    function syncControls() {
        $('expenseFields').disabled =
            !authorized ||
            !canManage ||
            busy ||
            !ready ||
            projects.length === 0;

        $('refreshExpenses').disabled =
            !authorized || busy;

        $('signOut').disabled = busy;

        list.querySelectorAll('button, input')
            .forEach(node => {

                node.disabled =
                    !authorized ||
                    !(node.dataset.publication === 'true' ? canPublish : canManage) ||
                    busy ||
                    !ready ||
                    node.dataset.locked === 'true';
            });
    }

    function handleError(error) {
        if (error.status === 401) {
            window.location.replace('Login.html');
            return;
        }

        if (error.status === 403) {
            notify(
                'Access denied. Refresh the page to verify your session.',
                'error'
            );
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

    function projectFor(id) {
        return projects.find(project =>
            String(project.projectId) === String(id)
        );
    }

    function expenseFor(id) {
        return expenses.find(expense =>
            String(expense.expenseId) === String(id)
        );
    }

    function projectSpent(projectId) {
        return expenses
            .filter(expense =>
                String(expense.projectId) ===
                String(projectId)
            )
            .reduce(
                (total, expense) =>
                    total + cents(expense.amount),
                0
            );
    }

    function renderBudget() {
        const project = projectFor($('project').value);

        if (!project) {
            $('projectBudget').textContent = '—';
            $('projectSpent').textContent = '—';
            $('projectRemaining').textContent = '—';
            $('projectBudgetBar').style.width = '0%';

            $('budgetHint').textContent =
                'Select a project to view its budget.';

            return;
        }

        const budget = cents(project.allocatedBudget);
        const spent = projectSpent(project.projectId);
        const remaining = budget - spent;

        const utilization = budget > 0
            ? spent / budget * 100
            : 0;

        $('projectBudget').textContent =
            peso(budget / 100);

        $('projectSpent').textContent =
            peso(spent / 100);

        $('projectRemaining').textContent =
            peso(remaining / 100);

        $('projectBudgetBar').style.width =
            Math.max(0, Math.min(100, utilization)) + '%';

        let available = remaining;

        const original = expenseFor(editingId);

        if (
            original &&
            String(original.projectId) ===
            String(project.projectId)
        ) {
            available += cents(original.amount);
        }

        $('budgetHint').textContent =
            'Available for this transaction: ' +
            peso(available / 100);
    }

    function renderProjectOptions() {
        const select = $('project');
        const previous = select.value;

        select.replaceChildren();

        const placeholder = element(
            'option',
            'Choose a project'
        );

        placeholder.value = '';
        select.appendChild(placeholder);

        projects.forEach(project => {
            const option = element(
                'option',
                project.projectName
            );

            option.value = project.projectId;
            select.appendChild(option);
        });

        if (projectFor(previous)) {
            select.value = previous;

        } else if (projects.length) {
            select.value = projects[0].projectId;
        }

        renderBudget();
    }

    function resetForm() {
        editingId = null;

        form.reset();

        $('date').value = today();

        if (projects.length) {
            $('project').value = projects[0].projectId;
        }

        $('formTitle').textContent = 'Record expense';
        $('saveExpense').textContent = 'Record expense';
        $('cancelEdit').hidden = true;

        renderBudget();
    }

    // Chairperson can publish a separate, manually redacted image.
    function renderPublication(receipt, expenseId) {
        const panel = element('div', '', 'receipt-upload');
        const ids = publicReceipts.get(expenseId);
        if (!Array.isArray(ids)) {
            panel.appendChild(element('p', 'Public receipt status unavailable. Refresh records.', 'receipt-warning'));
            return panel;
        }
        const receiptId = String(receipt.receiptId);
        const path = '/public-receipts/' + encodeURIComponent(receiptId);
        const published = ids.includes(receiptId);
        panel.appendChild(element('strong', published ? 'Public copy published' : 'Not published',
            published ? 'receipt-success' : 'receipt-warning'));
        if (published) {
            const view = element('a', 'View public copy');
            view.href = '/api' + path + '/view';
            view.target = '_blank';
            view.rel = 'noopener noreferrer';
            panel.appendChild(view);
        }
        const upload = element('form', '', 'receipt-upload');
        const file = element('input');
        file.type = 'file';
        file.accept = 'image/jpeg,image/png';
        file.required = true;
        file.setAttribute('aria-label', 'Select redacted public receipt image');
        const consent = element('input');
        consent.type = 'checkbox';
        consent.required = true;
        const label = element('label');
        label.append(consent, document.createTextNode(' I reviewed this separate image and removed private information. Anyone may view or save it.'));
        const submit = element('button', published ? 'Replace public copy' : 'Publish public copy', 'expense-button primary-action');
        submit.type = 'submit';
        [file, consent, submit].forEach(node => node.dataset.publication = 'true');
        upload.append(element('small', 'Review the original receipt first. Upload a flattened, redacted JPG or PNG (5 MB max). Never upload a receipt containing personal details.', 'expense-muted'), file, label, submit);
        upload.addEventListener('submit', event => {
            event.preventDefault();
            if (!canPublish || busy || !ready || !upload.reportValidity()) return;
            const selected = file.files[0];
            if (!selected || !['image/jpeg', 'image/png'].includes(selected.type) || selected.size > MAX_FILE_SIZE) {
                notify('Select a valid JPG or PNG, maximum 5 MB.', 'error');
                return;
            }
            if (!window.confirm('Publish this reviewed image to everyone?')) return;
            const data = new FormData();
            data.append('file', selected);
            data.append('confirmed', String(consent.checked));
            run(async () => {
                await SKApi.request(path, {method: 'POST', body: data});
                await refreshAfterSave('Public receipt published. Original receipt remains private.');
            });
        });
        panel.appendChild(upload);
        if (published) {
            const withdraw = button('Withdraw public copy', 'danger-action', () => {
                if (!canPublish || busy || !ready || !window.confirm('Withdraw this public copy? Previously saved copies cannot be recalled.')) return;
                run(async () => {
                    await SKApi.request(path, {method: 'DELETE'});
                    await refreshAfterSave('Public copy withdrawn. Original receipt retained.');
                });
            });
            withdraw.dataset.publication = 'true';
            panel.appendChild(withdraw);
        }
        return panel;
    }

    // Render supporting receipt records
    function renderReceipts(expense) {
        const id = String(expense.expenseId);

        const box = element('div', '', 'receipt-box');

        box.appendChild(
            element('strong', 'Supporting receipts')
        );

        const records = receipts.get(id);

        if (!Array.isArray(records)) {
            box.appendChild(
                element(
                    'p',
                    'Unable to verify receipts. Refresh records.',
                    'receipt-warning'
                )
            );

            return box;
        }

        if (records.length === 0) {
            box.appendChild(
                element(
                    'span',
                    'Missing receipt',
                    'receipt-warning'
                )
            );

        } else {
            box.appendChild(
                element(
                    'span',
                    records.length + ' receipt(s) attached',
                    'receipt-success'
                )
            );
        }

        records.forEach(receipt => {
            const item = element(
                'div',
                '',
                'receipt-record'
            );

            const filename = element(
                'strong',
                receipt.fileName
            );

            const details = element(
                'p',
                receipt.contentType +
                ' · ' +
                (Number(receipt.fileSize) / 1024)
                    .toFixed(2) +
                ' KB',
                'expense-muted'
            );

            const link = element(
                'a',
                'Download receipt'
            );

            link.href =
                '/api/receipts/' +
                encodeURIComponent(receipt.receiptId) +
                '/download';

            item.append(filename, details, link);
            if (canPublish) {
                item.appendChild(renderPublication(receipt, id));
            }
            box.appendChild(item);
        });

        if (canManage) {
            const uploadForm = element(
                'form',
                '',
                'receipt-upload'
            );

            const fileInput = element('input');

            fileInput.type = 'file';
            fileInput.accept = '.jpg,.jpeg,.png,.pdf';
            fileInput.required = true;

            fileInput.setAttribute(
                'aria-label',
                'Receipt for expense ' + id
            );

            const submit = element(
                'button',
                'Upload receipt',
                'expense-button primary-action'
            );

            submit.type = 'submit';

            uploadForm.append(
                fileInput,

                element(
                    'small',
                    'JPG, JPEG, PNG or PDF · Maximum 5 MB',
                    'expense-muted'
                ),

                submit
            );

            uploadForm.addEventListener(
                'submit',
                function (event) {
                    event.preventDefault();

                    uploadReceipt(
                        expense,
                        fileInput.files[0]
                    );
                }
            );

            box.appendChild(uploadForm);
        }

        return box;
    }

    // Render actual expense records
    function renderExpenses() {
        list.replaceChildren();

        $('expenseCount').textContent =
            expenses.length +
            (expenses.length === 1
                ? ' expense'
                : ' expenses');

        if (!expenses.length) {
            list.textContent = 'No recorded expenses yet.';
            return;
        }

        const sorted = [...expenses].sort((a, b) =>
            String(b.expenseDate).localeCompare(
                String(a.expenseDate)
            ) ||
            Number(b.expenseId) - Number(a.expenseId)
        );

        sorted.forEach(expense => {

            const card = element(
                'article',
                '',
                'expense-card'
            );

            const project = projectFor(expense.projectId);

            card.append(
                element(
                    'small',
                    'Expense #' + expense.expenseId,
                    'expense-muted'
                ),

                element('h3', expense.expenseName),

                element(
                    'strong',
                    peso(expense.amount)
                ),

                element(
                    'p',
                    project
                        ? project.projectName
                        : 'SK Project'
                ),

                element(
                    'p',
                    expense.description || 'No description.',
                    'expense-muted'
                ),

                element(
                    'small',
                    'Expense date: ' + expense.expenseDate,
                    'expense-muted'
                )
            );

            if (canManage) {
                const records = receipts.get(
                    String(expense.expenseId)
                );

                const locked =
                    !Array.isArray(records) ||
                    records.length > 0;

                const actions = element(
                    'div',
                    '',
                    'expense-actions'
                );

                const edit = button(
                    'Edit expense',
                    'secondary-action',
                    () => editExpense(expense)
                );

                const remove = button(
                    'Delete expense',
                    'danger-action',
                    () => deleteExpense(expense)
                );

                edit.dataset.locked = String(locked);
                remove.dataset.locked = String(locked);

                actions.append(edit, remove);
                card.appendChild(actions);

                if (locked) {
                    card.appendChild(
                        element(
                            'small',
                            Array.isArray(records)
                                ? 'Protected: expenses with receipts cannot be edited or deleted.'
                                : 'Editing is unavailable until receipt status is verified.',
                            'expense-muted'
                        )
                    );
                }
            }

            card.appendChild(renderReceipts(expense));
            list.appendChild(card);
        });

        syncControls();
    }

    // Retrieve database records
    async function loadRecords() {
        ready = false;
        receipts.clear();
        publicReceipts.clear();

        list.textContent = 'Loading records...';
        $('expenseCount').textContent = '—';

        try {
            const [projectData, expenseData] =
                await Promise.all([
                    SKApi.request('/projects'),
                    SKApi.request('/expenses')
                ]);

            if (
                !Array.isArray(projectData) ||
                !Array.isArray(expenseData)
            ) {
                throw new Error(
                    'Invalid financial records received.'
                );
            }

            projects = projectData;
            expenses = expenseData;

            for (const expense of expenses) {
                const id = String(expense.expenseId);

                try {
                    const records =
                        await SKApi.request(
                            '/receipts/expense/' +
                            encodeURIComponent(id)
                        );

                    receipts.set(
                        id,
                        Array.isArray(records)
                            ? records
                            : null
                    );

                } catch (error) {
                    if (
                        error.status === 401 ||
                        error.status === 403
                    ) {
                        throw error;
                    }

                    receipts.set(id, null);
                }
                if (canPublish) {
                    try {
                        const published = await SKApi.request('/public-receipts/expense/' + encodeURIComponent(id));
                        publicReceipts.set(id, Array.isArray(published) ? published.map(String) : null);
                    } catch (error) {
                        publicReceipts.set(id, null);
                    }
                }
            }

            ready = true;

            renderProjectOptions();
            renderExpenses();

        } catch (error) {
            ready = false;
            projects = [];
            expenses = [];
            receipts.clear();

            list.textContent =
                'Unable to load records. Click Refresh records.';

            renderProjectOptions();

            throw error;
        }
    }

    async function refreshAfterSave(message) {
        resetForm();

        try {
            await loadRecords();

            notify(message, 'success');

        } catch (error) {
            if (
                error.status === 401 ||
                error.status === 403
            ) {
                throw error;
            }

            notify(
                message +
                ' Records could not be refreshed. ' +
                'Click Refresh records before making more changes.',
                'error'
            );
        }
    }

    // Populate the form for editing
    function editExpense(expense) {
        if (!canManage || busy || !ready) return;

        const records = receipts.get(
            String(expense.expenseId)
        );

        if (!Array.isArray(records) || records.length) {
            notify('This expense is protected.', 'error');
            return;
        }

        editingId = expense.expenseId;

        $('project').value = expense.projectId;
        $('expenseName').value = expense.expenseName;
        $('description').value = expense.description || '';
        $('amount').value = expense.amount;
        $('date').value = expense.expenseDate;

        $('formTitle').textContent =
            'Edit expense #' + editingId;

        $('saveExpense').textContent = 'Save changes';
        $('cancelEdit').hidden = false;

        renderBudget();

        form.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });

        $('expenseName').focus();
    }

    // Create or update expense
    form.addEventListener(
        'submit',
        async function (event) {
            event.preventDefault();

            if (
                !authorized ||
                !canManage ||
                busy ||
                !ready
            ) return;

            if (!form.reportValidity()) return;

            const project = projectFor($('project').value);

            const expenseName =
                $('expenseName').value.trim();

            const description =
                $('description').value.trim();

            const rawAmount = $('amount').value;
            const amount = Number(rawAmount);
            const expenseDate = $('date').value;

            if (
                !project ||
                !expenseName ||
                expenseName.length > 150 ||
                rawAmount === '' ||
                !Number.isFinite(amount) ||
                amount <= 0 ||
                amount > 9999999999.99 ||
                !expenseDate
            ) {
                notify(
                    'Complete all required fields with valid values.',
                    'error'
                );

                return;
            }

            const payload = {
                projectId: project.projectId,
                expenseName,
                description,
                amount,
                expenseDate
            };

            const isEditing = editingId !== null;

            const path = isEditing
                ? '/expenses/' + encodeURIComponent(editingId)
                : '/expenses';

            await run(async function () {

                notify(
                    isEditing
                        ? 'Saving expense changes...'
                        : 'Recording expense...'
                );

                try {
                    await SKApi.request(path, {
                        method: isEditing ? 'PUT' : 'POST',

                        headers: {
                            'Content-Type': 'application/json'
                        },

                        body: JSON.stringify(payload)
                    });

                } catch (error) {
                    if (error.status === 409) {
                        notify(
                            'Expense rejected. The transaction exceeds the available budget or conflicts with existing records.',
                            'error'
                        );

                        return;
                    }

                    throw error;
                }

                await refreshAfterSave(
                    isEditing
                        ? 'Expense updated successfully.'
                        : 'Expense recorded successfully. You may now upload its receipt.'
                );
            });
        }
    );

    // Delete eligible expense
    async function deleteExpense(expense) {
        if (!canManage || busy || !ready) return;

        const records = receipts.get(
            String(expense.expenseId)
        );

        if (!Array.isArray(records) || records.length) {
            notify(
                'This expense is protected or its receipt status is unknown.',
                'error'
            );

            return;
        }

        const confirmed = window.confirm(
            'Delete "' +
            expense.expenseName +
            '"? This cannot be undone.'
        );

        if (!confirmed) return;

        await run(async function () {
            notify('Deleting expense...');

            try {
                await SKApi.request(
                    '/expenses/' +
                    encodeURIComponent(expense.expenseId),
                    {
                        method: 'DELETE'
                    }
                );

            } catch (error) {
                if (error.status === 409) {
                    notify(
                        'This expense is protected by existing records.',
                        'error'
                    );

                    return;
                }

                throw error;
            }

            await refreshAfterSave(
                'Expense deleted successfully.'
            );
        });
    }

    // Upload receipt using multipart/form-data
    async function uploadReceipt(expense, file) {
        if (!canManage || busy || !ready) return;

        if (!file || file.size === 0) {
            notify(
                'Please select a valid receipt file.',
                'error'
            );

            return;
        }

        if (!ALLOWED_TYPES.includes(file.type)) {
            notify(
                'Unsupported file type. Choose JPG, PNG or PDF.',
                'error'
            );

            return;
        }

        if (file.size > MAX_FILE_SIZE) {
            notify(
                'Receipt exceeds the 5 MB file size limit.',
                'error'
            );

            return;
        }

        const data = new FormData();

        data.append('file', file);

        await run(async function () {
            notify('Uploading receipt...');

            try {
                await SKApi.request(
                    '/receipts/expense/' +
                    encodeURIComponent(expense.expenseId),
                    {
                        method: 'POST',
                        body: data
                    }
                );

            } catch (error) {
                if (error.status === 401) {
                    window.location.replace('Login.html');
                    return;
                }

                notify(
                    'Receipt upload failed. The expense remains saved. ' +
                    'Refresh records before retrying. ' +
                    error.message,
                    'error'
                );

                ready = false;

                return;
            }

            await refreshAfterSave(
                'Receipt uploaded successfully.'
            );
        });
    }

    $('project').addEventListener(
        'change',
        renderBudget
    );

    $('cancelEdit').addEventListener(
        'click',
        function () {
            if (!busy) {
                resetForm();
                notify('Editing cancelled.');
            }
        }
    );

    $('refreshExpenses').addEventListener(
        'click',
        function () {
            run(async function () {
                await loadRecords();

                resetForm();

                notify(
                    'Financial records refreshed.',
                    'success'
                );
            });
        }
    );

    // Mobile navigation
    function closeNav() {
        document.body.classList.remove('nav-open');

        $('navToggle').setAttribute(
            'aria-expanded',
            'false'
        );
    }

    $('navToggle').addEventListener(
        'click',
        function () {
            const open = document.body.classList.toggle(
                'nav-open'
            );

            this.setAttribute(
                'aria-expanded',
                String(open)
            );
        }
    );

    $('scrim').addEventListener(
        'click',
        closeNav
    );

    document.addEventListener(
        'keydown',
        function (event) {
            if (event.key === 'Escape') {
                closeNav();
            }
        }
    );

    // Server-managed logout
    $('signOut').addEventListener(
        'click',
        async function () {
            if (busy) return;

            busy = true;
            syncControls();

            try {
                await SKApi.Auth.logout();

                window.location.replace('Login.html');

            } catch (error) {
                busy = false;
                syncControls();
                handleError(error);
            }
        }
    );

    // Verify account and role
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

            const role = VIEW_ROLES.find(
                item => roles.includes(item)
            );

            if (!role) {
                notify(
                    'You do not have permission to access this page.',
                    'error'
                );

                return;
            }

            authorized = true;
            canManage = role === 'TREASURER';
            canPublish = role === 'CHAIRPERSON';

            $('whoami').textContent = ROLE_NAMES[role];
            $('accountEmail').textContent = user.email;

            $('expenseEditor').hidden = !canManage;

            $('expenseContent').classList.toggle(
                'read-only',
                !canManage
            );

            $('anomalyNav').hidden =
                !['CHAIRPERSON', 'TREASURER'].includes(role);

            $('activityNav').hidden =
                role !== 'CHAIRPERSON';

            if (!canManage) {
                $('pageTitle').textContent =
                    'Expenses and Receipts';

                $('pageSubtitle').textContent =
                    'View recorded expenditures and supporting documents.';
            }

            $('expenseContent').hidden = false;
            $('date').value = today();

            await run(async function () {
                await loadRecords();

                resetForm();

                notify(
                    canManage
                        ? 'Expense management is ready.'
                        : 'Financial records loaded. Read-only access.'
                );
            });

        } catch (error) {
            handleError(error);
        }
    }

    window.addEventListener(
        'pageshow',
        function (event) {
            if (event.persisted) {
                window.location.reload();
            }
        }
    );

    initialize();

})();
