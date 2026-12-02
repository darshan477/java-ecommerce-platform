/* Thin fetch wrapper around the ShopVerse REST API. */
(function () {
    'use strict';

    const TOKEN_KEY = 'shopverse.token';
    const USER_KEY = 'shopverse.user';
    const CART_KEY = 'shopverse.cart';

    class ApiError extends Error {
        constructor(message, status, payload) {
            super(message);
            this.name = 'ApiError';
            this.status = status;
            this.payload = payload;
        }
    }

    const Api = {
        TOKEN_KEY,
        USER_KEY,
        CART_KEY,
        ApiError,

        getToken() {
            return localStorage.getItem(TOKEN_KEY);
        },

        getUser() {
            try {
                const raw = localStorage.getItem(USER_KEY);
                return raw ? JSON.parse(raw) : null;
            } catch (err) {
                return null;
            }
        },

        setSession(auth) {
            localStorage.setItem(TOKEN_KEY, auth.token);
            localStorage.setItem(USER_KEY, JSON.stringify({
                email: auth.email,
                fullName: auth.fullName,
                role: auth.role
            }));
        },

        updateUser(user) {
            localStorage.setItem(USER_KEY, JSON.stringify(user));
        },

        clearSession() {
            localStorage.removeItem(TOKEN_KEY);
            localStorage.removeItem(USER_KEY);
        },

        async request(path, options) {
            const opts = options || {};
            const headers = { Accept: 'application/json' };
            if (opts.body !== undefined) {
                headers['Content-Type'] = 'application/json';
            }
            const token = this.getToken();
            if (token) {
                headers.Authorization = 'Bearer ' + token;
            }

            let response;
            try {
                response = await fetch(path, {
                    method: opts.method || 'GET',
                    headers,
                    body: opts.body === undefined ? undefined : JSON.stringify(opts.body)
                });
            } catch (err) {
                throw new ApiError('Network error — please check your connection.', 0);
            }

            if (response.status === 204) {
                return null;
            }

            const text = await response.text();
            let data = null;
            if (text) {
                try {
                    data = JSON.parse(text);
                } catch (err) {
                    data = text;
                }
            }

            if (!response.ok) {
                const message = data && typeof data === 'object' && data.message
                    ? data.message
                    : 'Request failed (' + response.status + ')';
                throw new ApiError(message, response.status, data);
            }

            return data;
        },

        products: {
            list(search, category) {
                const params = new URLSearchParams();
                if (search) params.set('search', search);
                if (category && category !== 'all') params.set('category', category);
                const qs = params.toString();
                return Api.request('/api/products' + (qs ? '?' + qs : ''));
            },
            categories() {
                return Api.request('/api/products/categories');
            },
            get(id) {
                return Api.request('/api/products/' + encodeURIComponent(id));
            },
            create(payload) {
                return Api.request('/api/admin/products', { method: 'POST', body: payload });
            },
            remove(id) {
                return Api.request('/api/admin/products/' + encodeURIComponent(id), { method: 'DELETE' });
            }
        },

        auth: {
            login(email, password) {
                return Api.request('/api/auth/login', { method: 'POST', body: { email, password } });
            },
            register(fullName, email, password) {
                return Api.request('/api/auth/register', { method: 'POST', body: { fullName, email, password } });
            },
            me() {
                return Api.request('/api/auth/me');
            }
        },

        orders: {
            checkout(payload) {
                return Api.request('/api/orders', { method: 'POST', body: payload });
            },
            list() {
                return Api.request('/api/orders');
            }
        }
    };

    window.Api = Api;
})();
