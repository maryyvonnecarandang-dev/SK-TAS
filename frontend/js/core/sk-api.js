(function (w) {
    'use strict';

    class ApiError extends Error {
        constructor(status, message) {
            super(message);
            this.name = 'ApiError';
            this.status = status;
        }
    }

    async function getCsrf() {
        const response = await fetch('/api/csrf', {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store'
        });

        if (!response.ok) {
            throw new ApiError(
                response.status,
                'Unable to obtain security token.'
            );
        }

        return response.json();
    }

    async function request(path, options = {}) {
        const method = (options.method || 'GET').toUpperCase();
        const headers = new Headers(options.headers || {});

        if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
            const csrf = await getCsrf();

            headers.set(
                csrf.headerName || 'X-CSRF-TOKEN',
                csrf.token
            );
        }

        const response = await fetch('/api' + path, {
            ...options,
            method,
            headers,
            credentials: 'same-origin',
            cache: 'no-store'
        });

        if (!response.ok) {
            const messages = {
                400: 'Invalid information provided.',
                401: 'Authentication required or invalid credentials.',
                403: 'You do not have permission.',
                404: 'Record not found.',
                409: 'The request conflicts with an existing record.',
                413: 'The uploaded file is too large.',
                415: 'Unsupported file type.'
            };

            throw new ApiError(
                response.status,
                messages[response.status] || 'Request failed.'
            );
        }

        if (response.status === 204) {
            return null;
        }

        const contentType =
            response.headers.get('content-type') || '';

        if (contentType.includes('application/json')) {
            return response.json();
        }

        return response.text();
    }

    const Auth = {
        async login(email, password) {
            await request('/auth/login', {
                method: 'POST',
                body: new URLSearchParams({
                    email: email.trim(),
                    password: password
                })
            });

            return this.current();
        },

        async register(fullName, email, password) {
            return request('/auth/register', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    fullName,
                    email,
                    password
                })
            });
        },

        async current() {
            try {
                return await request('/auth/me');
            } catch (error) {
                if (error.status === 401) {
                    return null;
                }

                throw error;
            }
        },

        async logout() {
            await request('/auth/logout', {
                method: 'POST'
            });
        }
    };

    w.SKApi = {
        request,
        Auth,
        ApiError
    };

})(window);
