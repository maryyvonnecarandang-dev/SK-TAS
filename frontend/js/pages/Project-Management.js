(function () {
    'use strict';

    const $ = id => document.getElementById(id);

    const form = $('projectForm');
    const list = $('projectList');

    let projects = [];
    let editingId = null;

    let authorized = false;
    let busy = false;
    let ready = false;

    function peso(value) {
        return new Intl.NumberFormat('en-PH', {
            style: 'currency',
            currency: 'PHP'
        }).format(Number(value));
    }

    function notify(message, type = '') {
        const box = $('pageMessage');

        box.textContent = message;
        box.className = 'message ' + type;
    }

    function syncControls() {
        $('projectFields').disabled =
            !authorized || busy || !ready;

        $('refreshProjects').disabled =
            !authorized || busy;

        list.querySelectorAll('button').forEach(button => {
            button.disabled =
                !authorized || busy || !ready;
        });
    }

    function resetForm() {
        editingId = null;

        form.reset();

        $('formTitle').textContent = 'Create project';

        $('saveProject').textContent = 'Create project';

        $('cancelEdit').hidden = true;
    }

    function createElement(tag, text, className) {
        const element = document.createElement(tag);

        element.textContent = text;

        if (className) {
            element.className = className;
        }

        return element;
    }

    function handleError(error) {
        if (error.status === 401) {
            window.location.replace('Login.html');
            return;
        }

        if (error.status === 403) {
            authorized = false;

            $('managementContent').hidden = true;

            notify(
                'You do not have permission to manage projects.',
                'error'
            );

            syncControls();
            return;
        }

        notify(error.message, 'error');
    }

    async function run(task) {
        if (!authorized || busy) {
            return;
        }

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

    function renderProjects() {
        list.replaceChildren();

        $('projectCount').textContent =
            projects.length +
            (projects.length === 1 ? ' project' : ' projects');

        if (!projects.length) {
            list.textContent = 'No projects yet.';
            return;
        }

        projects.forEach(project => {

            const card = createElement(
                'article',
                '',
                'project-card'
            );

            const id = createElement(
                'small',
                'Project #' + project.projectId,
                'muted'
            );

            const title = createElement(
                'h3',
                project.projectName
            );

            const description = createElement(
                'p',
                project.description || 'No description.',
                'muted'
            );

            const status = createElement(
                'span',
                project.status,
                'status'
            );

            const budget = createElement(
                'strong',
                'Allocated budget: ' +
                peso(project.allocatedBudget)
            );

            const actions = createElement(
                'div',
                '',
                'actions'
            );

            const editButton = createElement(
                'button',
                'Edit project',
                'secondary'
            );

            editButton.type = 'button';

            editButton.addEventListener(
                'click',
                () => editProject(project)
            );

            const deleteButton = createElement(
                'button',
                'Delete project',
                'danger'
            );

            deleteButton.type = 'button';

            deleteButton.addEventListener(
                'click',
                () => deleteProject(project)
            );

            actions.append(
                editButton,
                deleteButton
            );

            card.append(
                id,
                title,
                status,
                description,
                budget,
                actions
            );

            list.appendChild(card);
        });

        syncControls();
    }

    async function loadProjects() {
        ready = false;

        list.textContent = 'Loading projects...';

        $('projectCount').textContent = '—';

        try {
            const data =
                await SKApi.request('/projects');

            if (!Array.isArray(data)) {
                throw new Error(
                    'Invalid project data received.'
                );
            }

            projects = data;

            ready = true;

            renderProjects();

        } catch (error) {
            list.textContent =
                'Unable to load projects. Try refreshing.';

            throw error;
        }
    }

    function editProject(project) {
        if (!authorized || busy || !ready) {
            return;
        }

        editingId = project.projectId;

        $('projectName').value =
            project.projectName;

        $('description').value =
            project.description || '';

        $('allocatedBudget').value =
            project.allocatedBudget;

        $('projectStatus').value =
            project.status;

        $('formTitle').textContent =
            'Edit project #' + editingId;

        $('saveProject').textContent =
            'Save changes';

        $('cancelEdit').hidden = false;

        form.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });

        $('projectName').focus();
    }

    async function refreshAfterMutation(message) {
        resetForm();

        try {
            await loadProjects();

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
                ' However, the project list could not be refreshed. ' +
                'Click Refresh to retrieve the latest records.',
                'error'
            );
        }
    }

    form.addEventListener(
        'submit',
        async function (event) {

            event.preventDefault();

            if (!authorized || busy || !ready) {
                return;
            }

            if (!form.reportValidity()) {
                return;
            }

            const projectName =
                $('projectName').value.trim();

            const description =
                $('description').value.trim();

            const rawBudget =
                $('allocatedBudget').value;

            const allocatedBudget =
                Number(rawBudget);

            const status =
                $('projectStatus').value;

            if (
                !projectName ||
                projectName.length > 150
            ) {
                notify(
                    'Enter a valid project name.',
                    'error'
                );

                return;
            }

            if (
                rawBudget === '' ||
                !Number.isFinite(allocatedBudget) ||
                allocatedBudget < 0 ||
                allocatedBudget > 9999999999.99
            ) {
                notify(
                    'Enter a valid allocated budget.',
                    'error'
                );

                return;
            }

            if (
                !['Upcoming', 'Ongoing', 'Completed']
                    .includes(status)
            ) {
                notify(
                    'Select a valid project status.',
                    'error'
                );

                return;
            }

            const payload = {
                projectName,
                description,
                allocatedBudget,
                status
            };

            const isEditing = editingId !== null;

            const path = isEditing
                ? '/projects/' +
                    encodeURIComponent(editingId)
                : '/projects';

            await run(async function () {

                notify(
                    isEditing
                        ? 'Saving changes...'
                        : 'Creating project...'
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
                            'Project changes were rejected. ' +
                            'The requested budget or update ' +
                            'conflicts with existing records.',
                            'error'
                        );

                        return;
                    }

                    throw error;
                }

                await refreshAfterMutation(
                    isEditing
                        ? 'Project updated successfully.'
                        : 'Project created successfully.'
                );
            });
        }
    );

    async function deleteProject(project) {
        if (!authorized || busy || !ready) {
            return;
        }

        const confirmed = window.confirm(
            'Delete "' + project.projectName + '"?\n\n' +
            'Only eligible projects without dependent records ' +
            'can be deleted.'
        );

        if (!confirmed) {
            return;
        }

        await run(async function () {

            notify('Deleting project...');

            try {
                await SKApi.request(
                    '/projects/' +
                    encodeURIComponent(project.projectId),
                    {
                        method: 'DELETE'
                    }
                );

            } catch (error) {
                if (error.status === 409) {
                    notify(
                        'This project cannot be deleted because ' +
                        'existing records depend on it.',
                        'error'
                    );

                    return;
                }

                throw error;
            }

            await refreshAfterMutation(
                'Project deleted successfully.'
            );
        });
    }

    $('cancelEdit').addEventListener(
        'click',
        function () {
            if (!busy) {
                resetForm();
                notify('Editing cancelled.');
            }
        }
    );

    $('refreshProjects').addEventListener(
        'click',
        function () {
            run(async function () {
                await loadProjects();

                resetForm();

                notify(
                    'Project records refreshed.',
                    'success'
                );
            });
        }
    );

    async function initialize() {
        try {
            const user =
                await SKApi.Auth.current();

            if (!user) {
                window.location.replace('Login.html');
                return;
            }

            const roles = (user.roles || []).map(
                role => role.replace(/^ROLE_/, '')
            );

            if (!roles.includes('CHAIRPERSON')) {
                notify(
                    'Only the Chairperson can manage projects.',
                    'error'
                );

                return;
            }

            authorized = true;

            $('managementContent').hidden = false;

            await run(async function () {
                await loadProjects();

                notify('Project management is ready.');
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
