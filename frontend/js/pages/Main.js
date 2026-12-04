(function () {
    'use strict';

    const STAGES = [
        'Upcoming',
        'Ongoing',
        'Completed'
    ];

    const BADGE = {
        Upcoming: 'background: #E6EAF3; color: #34415E',
        Ongoing: 'background: #DCE8FF; color: #1B3F8F',
        Completed: 'background: #D8F1EA; color: #0B5D4B'
    };

    let projects = [];
    let expenses = [];
    let activeFilter = 'All';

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

    // Convert values into numbers
    function num(value) {
        const number = Number(value);

        return Number.isFinite(number)
            ? number
            : 0;
    }

    // Limit progress bar width
    function clamp(value) {
        return Math.max(0, Math.min(100, value));
    }

    // Format Philippine peso values
    function peso(value) {
        return new Intl.NumberFormat('en-PH', {
            style: 'currency',
            currency: 'PHP',
            maximumFractionDigits: 2
        }).format(num(value));
    }

    // Format percentages
    function percentage(value) {
        return num(value).toLocaleString('en-PH', {
            maximumFractionDigits: 2
        }) + '%';
    }

    // Calculate expense totals by project
    function buildExpenseTotals() {
        spentByProject.clear();

        expenses.forEach(expense => {
            const id = String(expense.projectId);

            const previous =
                spentByProject.get(id) || 0;

            const cents =
                Math.round(num(expense.amount) * 100);

            spentByProject.set(
                id,
                previous + cents
            );
        });
    }

    function spent(project) {
        return (
            spentByProject.get(
                String(project.projectId)
            ) || 0
        ) / 100;
    }

    function budgetPercentage(project) {
        const budget = num(project.allocatedBudget);

        return budget > 0
            ? spent(project) / budget * 100
            : 0;
    }

    // Create a budget utilization bar
    function bar(pct, color) {
        return `
            <div style="
                height: 8px;
                border-radius: 999px;
                background: #E6EAF3;
                overflow: hidden;
            ">
                <div style="
                    height: 100%;
                    border-radius: 999px;
                    background: ${color};
                    width: ${clamp(pct)}%;
                "></div>
            </div>
        `;
    }

    // Render overall budget information
    function renderSummary(summary) {
        document.getElementById('kBudget').textContent =
            peso(summary.totalAllocatedBudget);

        document.getElementById('kSpent').textContent =
            peso(summary.totalExpenses);

        document.getElementById('kRemaining').textContent =
            peso(summary.remainingBudget);

        document.getElementById('kCount').textContent =
            projects.length;

        document.getElementById('totalUsedText').textContent =
            peso(summary.totalExpenses) +
            ' of ' +
            peso(summary.totalAllocatedBudget) +
            ' (' +
            percentage(summary.utilizationPercentage) +
            ')';

        document.getElementById('totalUsedBar').style.width =
            clamp(num(summary.utilizationPercentage)) + '%';
    }

    // Render the latest recorded expense
    function renderLatestExpense() {
        const box = document.getElementById('latestReceipt');

        if (expenses.length === 0) {
            box.textContent = 'No expenses recorded yet.';
            return;
        }

        const sorted = [...expenses].sort((a, b) => {
            const dateA = String(
                a.createdAt || a.expenseDate
            );

            const dateB = String(
                b.createdAt || b.expenseDate
            );

            return dateB.localeCompare(dateA) ||
                num(b.expenseId) - num(a.expenseId);
        });

        const latest = sorted[0];

        const project = projects.find(p =>
            String(p.projectId) === String(latest.projectId)
        );

        box.innerHTML = `
            <div class="latest-receipt-info">

                <strong>
                    ${esc(latest.expenseName)}
                </strong>

                <span>
                    ${esc(project?.projectName || 'SK Project')}
                </span>

                <strong class="receipt-amount">
                    ${peso(latest.amount)}
                </strong>

                <small>
                    ${esc(latest.expenseDate)}
                </small>

                <span>
                    ${esc(latest.description)}
                </span>

            </div>
        `;
    }

    // Render project status filters
    function renderFilters() {
        const box = document.getElementById('filters');

        box.innerHTML = ['All', ...STAGES].map(name => {
            const selected = name === activeFilter;

            return `
                <button
                    type="button"
                    data-f="${esc(name)}"
                    aria-pressed="${selected}"
                    style="
                        min-height: 44px;
                        padding: 0 18px;
                        border-radius: 999px;
                        font-family: inherit;
                        font-size: 15px;
                        font-weight: 600;
                        cursor: pointer;
                        border: 1.5px solid
                            ${selected ? '#12306B' : '#C7CEDD'};
                        background:
                            ${selected ? '#12306B' : '#FFFFFF'};
                        color:
                            ${selected ? '#FFFFFF' : '#1A2238'};
                    "
                >
                    ${esc(name)}
                </button>
            `;
        }).join('');
    }

    // Render project cards
    function renderProjects() {
        const grid = document.getElementById('projectGrid');

        const list = projects.filter(project =>
            activeFilter === 'All' ||
            project.status === activeFilter
        );

        if (list.length === 0) {
            grid.style.display = 'block';

            grid.innerHTML = `
                <div style="
                    background: #FFFFFF;
                    border: 1px dashed #AEB8D0;
                    border-radius: 14px;
                    padding: 32px 24px;
                    text-align: center;
                    color: #55607A;
                ">
                    ${projects.length === 0
                        ? 'No projects yet.'
                        : 'No projects with this status.'}
                </div>
            `;

            return;
        }

        grid.style.display = 'grid';

        grid.innerHTML = list.map(project => {
            const budget = num(project.allocatedBudget);
            const totalSpent = spent(project);
            const remaining = budget - totalSpent;
            const utilization = budgetPercentage(project);

            const badgeStyle =
                STAGES.includes(project.status)
                    ? BADGE[project.status]
                    : BADGE.Upcoming;

            return `
                <a class="pcard"
                   href="Project-Detail-Resident.html?id=${esc(encodeURIComponent(String(project.projectId)))}"
                   style="
                    text-decoration: none;
                    color: inherit;
                    min-width: 0;
                    background: #FFFFFF;
                    border: 1px solid #E1E5EE;
                    border-radius: 14px;
                    padding: 20px;
                    display: flex;
                    flex-direction: column;
                    gap: 14px;
                ">

                    <div style="
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        gap: 8px;
                    ">

                        <span style="color: #55607A">
                            Project #${esc(project.projectId)}
                        </span>

                        <span style="
                            padding: 4px 12px;
                            border-radius: 999px;
                            font-size: 13px;
                            font-weight: 600;
                            ${badgeStyle}
                        ">
                            ${esc(project.status)}
                        </span>

                    </div>

                    <h3 style="
                        margin: 0;
                        font-family: 'Space Grotesk', sans-serif;
                        font-weight: 600;
                        font-size: 22px;
                    ">
                        ${esc(project.projectName)}
                    </h3>

                    <p style="
                        color: #55607A;
                        margin: 0;
                    ">
                        ${esc(project.description)}
                    </p>

                    <div style="
                        display: flex;
                        flex-direction: column;
                        gap: 8px;
                    ">

                        <div style="
                            display: flex;
                            justify-content: space-between;
                            gap: 8px;
                            font-size: 14px;
                        ">

                            <span style="color: #55607A">
                                Budget utilization
                            </span>

                            <strong>
                                ${percentage(utilization)}
                            </strong>

                        </div>

                        ${bar(utilization, '#2457C5')}

                    </div>

                    <div style="
                        display: flex;
                        flex-direction: column;
                        gap: 8px;
                        font-size: 14px;
                    ">

                        <span>
                            Allocated budget:
                            <strong>${peso(budget)}</strong>
                        </span>

                        <span>
                            Total spent:
                            <strong>${peso(totalSpent)}</strong>
                        </span>

                        <span>
                            Remaining budget:
                            <strong>${peso(remaining)}</strong>
                        </span>

                    </div>

                    <span style="color: #12306B; font-weight: 600">
                        View project details and feedback →
                    </span>
                </a>
            `;
        }).join('');
    }

    // Update community participation based on the server session.
    function renderCommunityBanner(user) {
        const title = document.getElementById('communityTitle');
        const description = document.getElementById('communityDescription');
        const action = document.getElementById('communityAction');

        const roles = (user?.roles || []).map(
            role => role.replace(/^ROLE_/, '')
        );

        if (!user) {
            title.textContent = 'Got an idea for the community?';

            description.textContent =
                'Create a resident account to submit suggestions, vote, and share feedback.';

            action.textContent = 'Create an account';
            action.href = 'Register.html';

        } else if (roles.includes('RESIDENT')) {
            title.textContent = 'Have a say in your community.';

            description.textContent =
                'Submit your ideas, vote on approved suggestions, and share project feedback.';

            action.textContent = 'Join community discussions';
            action.href = 'Suggestions.html';

        } else {
            title.textContent = 'Community participation';

            description.textContent =
                'Explore approved suggestions and resident priorities.';

            action.textContent = 'View suggestions';
            action.href = 'Suggestions.html';
        }
    }

    // Initialize header and check server session
    async function initializeHeader() {
        const header = document.querySelector('header');

        function updateHeaderHeight() {
            document.documentElement.style.setProperty(
                '--hdr-h',
                header.offsetHeight + 'px'
            );
        }

        if (header) {
            updateHeaderHeight();

            window.addEventListener(
                'resize',
                updateHeaderHeight
            );

            if (document.fonts && document.fonts.ready) {
                document.fonts.ready.then(
                    updateHeaderHeight
                );
            }
        }

        const authLink = document.getElementById('authLink');

        try {
            const user = await SKApi.Auth.current();

            authLink.textContent = user ? 'My account' : 'Log in';
            authLink.href = 'Login.html';

            renderCommunityBanner(user);

            if (header) updateHeaderHeight();

        } catch (error) {
            console.error(
                'Session check failed:',
                error
            );
        }
    }

    // Retrieve real data from Java backend
    async function loadDashboard() {
        const grid = document.getElementById('projectGrid');

        grid.textContent = 'Loading projects...';

        try {
            const [projectData, summary, expenseData] =
                await Promise.all([

                    SKApi.request('/projects'),

                    SKApi.request('/budgets/summary'),

                    SKApi.request('/expenses')

                ]);

            projects = projectData;
            expenses = expenseData;

            buildExpenseTotals();

            renderSummary(summary);
            renderLatestExpense();
            renderFilters();
            renderProjects();

        } catch (error) {
            console.error(
                'Dashboard loading failed:',
                error
            );

            grid.textContent =
                'Unable to load projects. Please refresh the page.';

            document.getElementById('totalUsedText').textContent =
                'Budget data unavailable';

            document.getElementById('latestReceipt').textContent =
                'Expense data unavailable';
        }
    }

    // Handle project filter selection
    document.getElementById('filters').addEventListener(
        'click',

        function (event) {
            const button = event.target.closest(
                'button[data-f]'
            );

            if (!button) return;

            activeFilter = button.dataset.f;

            renderFilters();
            renderProjects();
        }
    );

    // Refresh restored browser pages after account changes.
    window.addEventListener('pageshow', function (event) {
        if (event.persisted) window.location.reload();
    });

    // Initialize dashboard
    initializeHeader();
    loadDashboard();

})();
