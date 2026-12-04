
(function () {
    'use strict';

    const $ = id => document.getElementById(id);

    const OFFICER_ROLES = [
        'CHAIRPERSON',
        'TREASURER',
        'SECRETARY',
        'KAGAWAD'
    ];

    const ROLE_NAMES = {
        CHAIRPERSON: 'Chairperson',
        TREASURER: 'Treasurer',
        SECRETARY: 'Secretary',
        KAGAWAD: 'Kagawad'
    };

    const PERMISSIONS = {
        CHAIRPERSON: [
            'Manage SK projects',
            'Manage officer accounts',
            'Review resident suggestions',
            'View receipts',
            'View resident feedback',
            'Review financial anomalies',
            'View audit trail'
        ],

        TREASURER: [
            'Record and manage expenses',
            'Upload and view receipts',
            'Monitor project budgets',
            'Review financial anomalies'
        ],

        SECRETARY: [
            'View SK projects',
            'Monitor financial records',
            'View supporting receipts',
            'View resident feedback'
        ],

        KAGAWAD: [
            'View SK projects',
            'Monitor project status',
            'View budgets and expenditures'
        ]
    };

    let currentUser = null;
    let currentRole = null;

    let projects = [];
    let expenses = [];
    let auditLogs = [];

    let selectedStatus = 'All';

    const spentByProject = new Map();

    // Escape user-generated text
    function esc(value) {
        return String(value ?? '').replace(
            /[&<>"']/g,
            character => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            })[character]
        );
    }

    function num(value) {
        const number = Number(value);

        return Number.isFinite(number)
            ? number
            : 0;
    }

    function peso(value) {
        return new Intl.NumberFormat('en-PH', {
            style: 'currency',
            currency: 'PHP'
        }).format(num(value));
    }

    function clamp(value) {
        return Math.max(
            0,
            Math.min(100, value)
        );
    }

    function percent(value) {
        return num(value).toLocaleString('en-PH', {
            maximumFractionDigits: 2
        }) + '%';
    }

    function empty(message) {
        return `
            <div class="live-record live-muted">
                ${esc(message)}
            </div>
        `;
    }

    function formatDate(value) {
        if (!value) return '—';

        const date = new Date(value);

        return Number.isNaN(date.getTime())
            ? String(value)
            : date.toLocaleString('en-PH');
    }

    function showMessage(message) {
        $('pageMessage').textContent = message;
        $('pageMessage').style.display = '';
    }

    function hideMessage() {
        $('pageMessage').style.display = 'none';
    }

    function hasRole(...roles) {
        return roles.includes(currentRole);
    }

    function bar(value) {
        return `
            <div class="live-bar">
                <div class="live-bar-fill"
                     style="width:${clamp(value)}%">
                </div>
            </div>
        `;
    }

    // Calculate total expenses per project
    function buildExpenseTotals() {
        spentByProject.clear();

        expenses.forEach(expense => {
            const id = String(expense.projectId);

            const previous =
                spentByProject.get(id) || 0;

            const cents =
                Math.round(num(expense.amount) * 100);

            spentByProject.set(id, previous + cents);
        });
    }

    function projectSpent(project) {
        return (
            spentByProject.get(
                String(project.projectId)
            ) || 0
        ) / 100;
    }

    function projectUtilization(project) {
        const budget = num(project.allocatedBudget);

        return budget > 0
            ? projectSpent(project) / budget * 100
            : 0;
    }

    // Render authenticated account
    function renderAccount() {
        const roleName = ROLE_NAMES[currentRole];

        // Financial report navigation
        {
            const nav = $('officerNav');

            nav.querySelectorAll('a').forEach(link => {
                if (
                    link.id === 'financialReportNav' ||
                    (link.getAttribute('href') || '')
                        .includes('Generate-Report.html')
                ) {
                    link.remove();
                }
            });

            if (
                hasRole('CHAIRPERSON') ||
                hasRole('TREASURER') ||
                hasRole('SECRETARY')
            ) {
                const reportLink = document.createElement('a');

                reportLink.id = 'financialReportNav';
                reportLink.href = 'Generate-Report.html';
                reportLink.textContent = 'Financial reports';

                nav.appendChild(reportLink);
            }
        }


        const oldOfficerLink = $('officerManagementNav');

        if (oldOfficerLink) {
            oldOfficerLink.remove();
        }

        if (hasRole('CHAIRPERSON')) {
            const link = document.createElement('a');

            link.id = 'officerManagementNav';
            link.href = 'Officer-Management.html';
            link.textContent = 'Manage officers';

            const projectLink = $('projectManagementNav');

            if (projectLink) {
                projectLink.insertAdjacentElement(
                    'afterend',
                    link
                );
            } else {
                $('officerNav').appendChild(link);
            }
        }


        const oldSuggestionLink = $('suggestionReviewNav');

        if (oldSuggestionLink) {
            oldSuggestionLink.remove();
        }

        if (hasRole('CHAIRPERSON')) {
            const link = document.createElement('a');

            link.id = 'suggestionReviewNav';
            link.href = 'Suggestions.html#reviewPanel';
            link.textContent = 'Review suggestions';

            const projectLink = $('projectManagementNav');

            if (projectLink) {
                projectLink.insertAdjacentElement(
                    'afterend',
                    link
                );
            } else {
                $('officerNav').appendChild(link);
            }
        }


        const oldExpenseLink = $('expenseManagementNav');

        if (oldExpenseLink) {
            oldExpenseLink.remove();
        }

        if (hasRole(
            'CHAIRPERSON',
            'TREASURER',
            'SECRETARY'
        )) {
            const link = document.createElement('a');

            link.id = 'expenseManagementNav';
            link.href = 'Record-Expense.html';

            link.textContent =
                hasRole('TREASURER')
                    ? 'Manage expenses'
                    : 'View receipts';

            const expenseLink = document.querySelector(
                '#officerNav a[href="#expenses"]'
            );

            if (expenseLink) {
                expenseLink.insertAdjacentElement(
                    'afterend',
                    link
                );
            } else {
                $('officerNav').appendChild(link);
            }
        }


        const oldManagementLink = $('projectManagementNav');

        if (oldManagementLink) {
            oldManagementLink.remove();
        }

        if (hasRole('CHAIRPERSON')) {

            const link = document.createElement('a');

            link.id = 'projectManagementNav';
            link.href = 'Project-Management.html';
            link.textContent = 'Manage projects';

            const projectsLink = document.querySelector(
                '#officerNav a[href="#projects"]'
            );

            if (projectsLink) {
                projectsLink.insertAdjacentElement(
                    'afterend',
                    link
                );
            } else {
                $('officerNav').appendChild(link);
            }
        }


        $('whoami').textContent = roleName;

        $('accountEmail').textContent =
            currentUser.email;

        $('roleBadge').textContent = roleName;

        $('welcomeMessage').textContent =
            'Welcome, ' + roleName + '.';

        $('rolePermissions').innerHTML =
            PERMISSIONS[currentRole].map(permission => `
                <div class="live-record">
                    ${esc(permission)}
                </div>
            `).join('') +
            `<small class="live-muted">
                These are your assigned backend permissions.
                Use the available sidebar tools to manage SK records.
            </small>`;

        const canViewAnomalies = hasRole(
            'CHAIRPERSON',
            'TREASURER'
        );

        const canViewAudit = hasRole('CHAIRPERSON');

        $('anomalyNav').style.display =
            canViewAnomalies ? '' : 'none';

        $('anomalies').style.display =
            canViewAnomalies ? '' : 'none';

        $('activityNav').style.display =
            canViewAudit ? '' : 'none';

        $('activity').style.display =
            canViewAudit ? '' : 'none';
    }

    // Render budget statistics
    function renderSummary(summary) {
        $('totalBudget').textContent =
            peso(summary.totalAllocatedBudget);

        $('totalSpent').textContent =
            peso(summary.totalExpenses);

        $('remainingBudget').textContent =
            peso(summary.remainingBudget);

        $('projectCount').textContent =
            projects.length;

        $('utilizationText').textContent =
            peso(summary.totalExpenses) +
            ' of ' +
            peso(summary.totalAllocatedBudget) +
            ' (' +
            percent(summary.utilizationPercentage) +
            ')';

        $('utilizationBar').style.width =
            clamp(num(summary.utilizationPercentage)) + '%';

        $('upcomingCount').textContent =
            projects.filter(
                p => p.status === 'Upcoming'
            ).length;

        $('ongoingCount').textContent =
            projects.filter(
                p => p.status === 'Ongoing'
            ).length;

        $('completedCount').textContent =
            projects.filter(
                p => p.status === 'Completed'
            ).length;
    }

    // Render project cards
    function renderProjects() {
        const list = projects.filter(project =>
            selectedStatus === 'All' ||
            project.status === selectedStatus
        );

        if (!list.length) {
            $('projectsBody').innerHTML =
                empty('No projects with this status.');

            return;
        }

        $('projectsBody').innerHTML =
            list.map(project => {

                const budget =
                    num(project.allocatedBudget);

                const spent =
                    projectSpent(project);

                const remaining = budget - spent;

                const utilization =
                    projectUtilization(project);

                return `
                    <article class="live-record">

                        <small>
                            Project #${esc(project.projectId)}
                        </small>

                        <strong style="font-size:18px">
                            ${esc(project.projectName)}
                        </strong>

                        <span>
                            ${esc(project.description)}
                        </span>

                        <span>
                            Status:
                            <strong>
                                ${esc(project.status)}
                            </strong>
                        </span>

                        <span>
                            Allocated budget:
                            <strong>${peso(budget)}</strong>
                        </span>

                        <span>
                            Total spent:
                            <strong>${peso(spent)}</strong>
                        </span>

                        <span>
                            Remaining:
                            <strong>${peso(remaining)}</strong>
                        </span>

                        <small>
                            Budget utilization:
                            ${percent(utilization)}
                        </small>

                        ${bar(utilization)}

                    </article>
                `;
            }).join('');
    }

    // Render spending chart for each project
    function renderProjectChart() {
        if (!projects.length) {
            $('categoryBars').innerHTML =
                empty('No project budgets yet.');

            return;
        }

        $('categoryBars').innerHTML =
            projects.map(project => `
                <div style="
                    display:flex;
                    flex-direction:column;
                    gap:8px;
                    margin-bottom:16px
                ">

                    <strong>
                        ${esc(project.projectName)}
                    </strong>

                    <small>
                        ${peso(projectSpent(project))}
                        /
                        ${peso(project.allocatedBudget)}
                    </small>

                    ${bar(projectUtilization(project))}

                </div>
            `).join('');
    }

    // Render monthly expenditures
    function renderMonthlyChart() {
        const months = new Map();

        expenses.forEach(expense => {
            const month = String(
                expense.expenseDate || ''
            ).slice(0, 7);

            if (!/^\d{4}-\d{2}$/.test(month)) {
                return;
            }

            const previous =
                months.get(month) || 0;

            months.set(
                month,
                previous +
                Math.round(num(expense.amount) * 100)
            );
        });

        const keys =
            [...months.keys()].sort().slice(-6);

        if (!keys.length) {
            $('monthlyBars').textContent =
                'No recorded expenses yet.';

            return;
        }

        const maximum = Math.max(
            ...keys.map(key => months.get(key)),
            1
        );

        $('monthlyBars').innerHTML =
            keys.map(key => {

                const amount = months.get(key);

                const height = Math.max(
                    4,
                    amount / maximum * 145
                );

                return `
                    <div style="
                        flex:1;
                        display:flex;
                        flex-direction:column;
                        align-items:center;
                        justify-content:flex-end;
                        height:100%;
                        gap:6px
                    ">

                        <small>
                            ${peso(amount / 100)}
                        </small>

                        <div style="
                            width:60%;
                            max-width:48px;
                            height:${height}px;
                            background:#2457C5;
                            border-radius:5px 5px 0 0
                        "></div>

                        <small>
                            ${esc(key)}
                        </small>

                    </div>
                `;
            }).join('');
    }

    // Render recorded expenses
    function renderExpenses() {
        if (!expenses.length) {
            $('expensesBody').innerHTML =
                empty('No expenses recorded yet.');

            return;
        }

        const sorted = [...expenses].sort((a, b) =>
            String(b.expenseDate || '').localeCompare(
                String(a.expenseDate || '')
            ) ||
            num(b.expenseId) - num(a.expenseId)
        );

        $('expensesBody').innerHTML =
            sorted.map(expense => {

                const project = projects.find(p =>
                    String(p.projectId) ===
                    String(expense.projectId)
                );

                return `
                    <article class="live-record">

                        <small>
                            Expense #${esc(expense.expenseId)}
                        </small>

                        <strong>
                            ${esc(expense.expenseName)}
                            — ${peso(expense.amount)}
                        </strong>

                        <span>
                            ${esc(project?.projectName || 'SK Project')}
                        </span>

                        <span>
                            ${esc(expense.description)}
                        </span>

                        <small>
                            Expense date:
                            ${esc(expense.expenseDate)}
                        </small>

                    </article>
                `;
            }).join('');
    }

    // Financial anomaly reports
    async function loadAnomalies() {
        if (!hasRole('CHAIRPERSON', 'TREASURER')) {
            return;
        }

        const feed = $('anomalyFeed');

        feed.textContent = 'Loading financial anomalies...';

        try {
            const anomalies =
                await SKApi.request('/anomalies');

            if (!anomalies.length) {
                feed.innerHTML =
                    empty('No financial anomalies detected.');

                return;
            }

            feed.innerHTML =
                anomalies.map(anomaly => {

                    const high =
                        anomaly.severity === 'HIGH';

                    const color =
                        high ? '#B3261E' : '#946200';

                    const type = String(
                        anomaly.type || ''
                    ).replace(/_/g, ' ');

                    return `
                        <article class="live-record">

                            <small style="
                                color:${color};
                                font-weight:600
                            ">
                                ${esc(anomaly.severity)}
                            </small>

                            <strong style="color:${color}">
                                ${esc(type)}
                            </strong>

                            <span>
                                ${esc(anomaly.projectName)}
                            </span>

                            <span>
                                ${esc(anomaly.message)}
                            </span>

                            <small>
                                Expense IDs:
                                ${esc(
                                    (anomaly.expenseIds || [])
                                        .join(', ')
                                )}
                            </small>

                        </article>
                    `;
                }).join('');

        } catch (error) {
            feed.textContent = error.message;
        }
    }

    // Render server-generated audit records
    function renderActivity() {
        const query =
            $('activitySearch').value
                .trim()
                .toLowerCase();

        const list = auditLogs.filter(log => {

            const searchable = [
                log.auditId,
                log.actorId,
                log.action,
                log.targetId,
                log.details
            ].join(' ').toLowerCase();

            return searchable.includes(query);
        });

        $('activityStats').innerHTML = `
            <div class="ra-stat">
                <strong>${auditLogs.length}</strong>
                <span>Latest records loaded</span>
            </div>

            <div class="ra-stat">
                <strong>
                    ${new Set(
                        auditLogs.map(log => log.actorId)
                    ).size}
                </strong>
                <span>Actors in loaded records</span>
            </div>
        `;

        if (!list.length) {
            $('activityFeed').innerHTML =
                empty('No matching audit records.');

            return;
        }

        $('activityFeed').innerHTML =
            list.map(log => `
                <article class="live-record">

                    <strong>
                        ${esc(
                            String(log.action)
                                .replace(/_/g, ' ')
                        )}
                    </strong>

                    <span>
                        ${esc(log.details)}
                    </span>

                    <small>
                        Actor ID: ${esc(log.actorId)}
                        · Target ID: ${esc(log.targetId)}
                        · Audit #${esc(log.auditId)}
                    </small>

                    <small>
                        ${esc(formatDate(log.createdAt))}
                    </small>

                </article>
            `).join('');
    }

    async function loadAudit() {
        if (!hasRole('CHAIRPERSON')) {
            return;
        }

        $('activityFeed').textContent =
            'Loading audit records...';

        $('activityRefresh').disabled = true;

        try {
            auditLogs =
                await SKApi.request('/audit?page=0');

            renderActivity();

        } catch (error) {
            auditLogs = [];

            $('activityStats').textContent = '';

            $('activityFeed').textContent =
                error.message;

        } finally {
            $('activityRefresh').disabled = false;
        }
    }

    // Load actual dashboard data
    async function loadDashboard() {
        $('refreshDashboard').disabled = true;

        showMessage('Loading dashboard data...');

        try {
            const [projectData, expenseData, summary] =
                await Promise.all([

                    SKApi.request('/projects'),

                    SKApi.request('/expenses'),

                    SKApi.request('/budgets/summary')

                ]);

            projects = projectData;
            expenses = expenseData;

            buildExpenseTotals();

            renderSummary(summary);
            renderProjects();
            renderProjectChart();
            renderMonthlyChart();
            renderExpenses();

            await Promise.all([
                loadAnomalies(),
                loadAudit()
            ]);

            hideMessage();

        } catch (error) {

            showMessage(
                'Unable to refresh dashboard: ' +
                error.message
            );

        } finally {
            $('refreshDashboard').disabled = false;
        }
    }

    // Project filters
    $('projectStatusTabs').addEventListener(
        'click',
        function (event) {

            const button = event.target.closest(
                '[data-status]'
            );

            if (!button) return;

            selectedStatus = button.dataset.status;

            document.querySelectorAll(
                '#projectStatusTabs .status-tab'
            ).forEach(tab => {

                tab.classList.toggle(
                    'active',
                    tab === button
                );

            });

            renderProjects();
        }
    );

    // Dashboard refresh
    $('refreshDashboard').addEventListener(
        'click',
        loadDashboard
    );

    // Audit search
    $('activitySearch').addEventListener(
        'input',
        function () {
            if (hasRole('CHAIRPERSON')) {
                renderActivity();
            }
        }
    );

    $('activityRefresh').addEventListener(
        'click',
        loadAudit
    );

    // Mobile sidebar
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

            const open =
                document.body.classList.toggle('nav-open');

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

    $('officerNav').addEventListener(
        'click',
        function (event) {

            const link = event.target.closest('a');

            if (!link) return;

            document.querySelectorAll(
                '#officerNav a'
            ).forEach(item => {

                item.classList.toggle(
                    'active',
                    item === link
                );

            });

            closeNav();
        }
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

            this.disabled = true;

            try {
                await SKApi.Auth.logout();

                window.location.replace('Login.html');

            } catch (error) {

                this.disabled = false;

                showMessage(error.message);
            }
        }
    );

    // Verify officer authentication
    async function initialize() {
        try {
            currentUser =
                await SKApi.Auth.current();

            if (!currentUser) {
                window.location.replace('Login.html');
                return;
            }

            const roles =
                (currentUser.roles || []).map(
                    role => role.replace(/^ROLE_/, '')
                );

            currentRole = OFFICER_ROLES.find(
                role => roles.includes(role)
            );

            if (!currentRole) {
                window.location.replace('Main.html');
                return;
            }

            renderAccount();

            $('view-dashboard').style.display = '';

            await loadDashboard();

        } catch (error) {

            showMessage(
                'Unable to verify your account: ' +
                error.message
            );
        }
    }

    // Recheck authentication when returning through browser history
    window.addEventListener('pageshow', function (event) {
        if (event.persisted) {
            $('view-dashboard').style.display = 'none';
            initialize();
        }
    });

    initialize();

})();
