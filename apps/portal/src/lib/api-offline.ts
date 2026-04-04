import axios, { AxiosRequestConfig } from 'axios';
import { supabase } from '@/integrations/supabase/client';
import { offlineStorage } from './offline/offline-storage';

// Enhanced API client with offline support
const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || '/api',
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request interceptor - check if online
api.interceptors.request.use(
    async (config) => {
        // Get auth token from Supabase session (never from localStorage directly)
        const { data: { session } } = await supabase.auth.getSession();
        const token = session?.access_token;
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        // If offline and it's a GET request, try cache first
        if (!navigator.onLine && config.method === 'get') {
            const cached = await offlineStorage.getCachedApiResponse(config.url || '');
            if (cached) {
                // Serving from cache (offline mode)
                // Return cached data as if it were a successful response
                return Promise.reject({
                    config,
                    response: { data: cached, status: 200 },
                    isFromCache: true,
                });
            }
        }

        // If offline and it's a mutation, queue it
        if (!navigator.onLine && ['post', 'put', 'patch', 'delete'].includes(config.method || '')) {
            await offlineStorage.queueOperation({
                type: (config.method?.toUpperCase() as 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE') || 'POST',
                url: config.url || '',
                data: config.data,
            });

            // Operation queued for sync when back online

            return Promise.reject({
                config,
                message: 'Operation queued. Will sync when online.',
                isQueued: true,
            });
        }

        return config;
    },
    (error) => Promise.reject(error)
);

// Response interceptor - cache successful GET responses
api.interceptors.response.use(
    async (response) => {
        const config = response.config as AxiosRequestConfig & { cacheEnabled?: boolean };

        // Cache GET requests
        if (config.method === 'get' && response.status === 200 && config.cacheEnabled !== false) {
            await offlineStorage.cacheApiResponse(config.url || '', response.data);
        }

        return response;
    },
    async (error) => {
        // Handle cached responses
        if (error.isFromCache) {
            return Promise.resolve(error.response);
        }

        // Handle queued operations
        if (error.isQueued) {
            // Return optimistic response
            return Promise.resolve({
                data: { queued: true, message: 'Will sync when online' },
                status: 202,
            });
        }

        // Network error - try cache for GET requests
        if (!error.response && error.config?.method === 'get') {
            const cached = await offlineStorage.getCachedApiResponse(error.config.url || '');
            if (cached) {
                // Serving from cache due to network error
                return Promise.resolve({ data: cached, status: 200 });
            }
        }

        return Promise.reject(error);
    }
);

export default api;
