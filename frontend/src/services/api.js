import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const api = axios.create({
    baseURL: API_URL,
});

api.interceptors.request.use(
    (config) => {
        const user = JSON.parse(localStorage.getItem('user'));
        if (user && user.token) {
            config.headers['Authorization'] = `Bearer ${user.token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

api.interceptors.response.use(
    (response) => {
        return response;
    },
    (error) => {
        if (error.response && error.response.status === 401) {
            // If it's a login failure or auth check, just reject (handled in component/context)
            if (error.config && (error.config.url.includes('/auth/login') || error.config.url.includes('/auth/me'))) {
                return Promise.reject(error);
            }

            // If it's a logout request, don't redirect - let the component handle it
            if (error.config && error.config.url.includes('/auth/logout')) {
                return Promise.reject(error);
            }

            // Otherwise, token is expired/invalid, clear local storage and redirect to login
            localStorage.removeItem('user');
            // Only redirect if not already on login page to prevent loops
            if (window.location.pathname !== '/') {
                window.location.href = '/';
            }
        }
        return Promise.reject(error);
    }
);

export default api;
