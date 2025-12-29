/**
 * Backend API Client
 * 
 * Uses Supabase JWT tokens for authentication with the NestJS backend.
 * All requests automatically include the current user's session token.
 */
import axios from 'axios';
import { supabase } from '@/integrations/supabase/client';

// Backend API URL - defaults to port 3000 where NestJS runs
const baseURL = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL || 'http://localhost:3000';

export const backendApi = axios.create({
    baseURL,
    headers: {
        'Content-Type': 'application/json',
    },
    timeout: 30000, // 30 second timeout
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
    (error) => {
        // Handle auth errors (401/403)
        if (error.response?.status === 401) {
            console.warn('[BackendAPI] Unauthorized request - session may have expired');
            // Optionally trigger a session refresh here
        }
        return Promise.reject(error);
    }
);
