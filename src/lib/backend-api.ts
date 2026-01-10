/**
 * Backend API Client
 * 
 * Uses Supabase JWT tokens for authentication with the NestJS backend.
 * All requests automatically include the current user's session token.
 * 
 * @example
 * import { backendApi } from '@/lib/backend-api';
 * 
 * // Make authenticated requests
 * const response = await backendApi.get('/students');
 * const students = response.data;
 */
import axios from 'axios';
import { supabase } from '@/integrations/supabase/client';
import { getConfig } from './config';

const config = getConfig();

// Backend API URL - defaults to port 3000 where NestJS runs
// Backend API URL - matches environment configuration
const baseURL = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL;

if (!baseURL) {
  console.warn('VITE_API_URL not set, defaulting to relative path /api');
}

// Fallback to relative path to allow proxying or same-origin in production if var is missing
// rather than assuming localhost:3000
const finalBaseURL = baseURL || '/api';

export const backendApi = axios.create({
    baseURL,
    timeout: config.api.timeout,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Add request interceptor to include Supabase JWT token
backendApi.interceptors.request.use(async (config) => {
    try {
        const { data: { session } } = await supabase.auth.getSession();

        if (session?.access_token) {
            config.headers.Authorization = `Bearer ${session.access_token}`;
        }
    } catch (error) {
        // Log error but don't block the request - let backend handle auth
        console.warn('[BackendAPI] Failed to get session:', error);
    }

    return config;
});

// Add response interceptor for error handling
backendApi.interceptors.response.use(
    (response) => response,
    async (error) => {
        // Handle auth errors (401/403)
        if (error.response?.status === 401) {
            console.warn('[BackendAPI] Unauthorized request - session may have expired');
            
            // Attempt to refresh the session
            try {
                const { data: { session }, error: refreshError } = await supabase.auth.refreshSession();
                
                if (session && !refreshError) {
                    // Retry the original request with new token
                    const originalRequest = error.config;
                    originalRequest.headers.Authorization = `Bearer ${session.access_token}`;
                    return axios(originalRequest);
                }
            } catch (refreshError) {
                console.error('[BackendAPI] Failed to refresh session:', refreshError);
            }
        }
        
        return Promise.reject(error);
    }
);
