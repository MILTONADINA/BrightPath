/**
 * Messages API (RTK Query)
 */

import { createApi } from '@reduxjs/toolkit/query/react';
import { supabase } from '@/integrations/supabase/client';

interface SupabaseQueryArgs {
    url: string;
    method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
    body?: Record<string, unknown>;
}

const supabaseBaseQuery = async ({ url, method, body }: SupabaseQueryArgs) => {
    try {
        const path = url.split('/').filter(Boolean);
        const table = path[0];

        const query = supabase.from(table);

        if (method === 'GET') {
            const { data, error } = await query.select('*');
            if (error) throw error;
            return { data };
        } else if (method === 'POST') {
            const { data, error } = await query.insert(body).select();
            if (error) throw error;
            return { data };
        }
    } catch (error) {
        return {
            error: {
                status: 'CUSTOM_ERROR',
                error: error instanceof Error ? error.message : 'Unknown error',
            },
        };
    }
};

export const messagesApi = createApi({
    reducerPath: 'messagesApi',
    baseQuery: supabaseBaseQuery,
    tagTypes: ['Message'],
    endpoints: (builder) => ({
        getMessages: builder.query({
            query: ({ userId }) => ({
                url: `messages?recipient_id=eq.${userId}`,
                method: 'GET',
            }),
            providesTags: ['Message'],
        }),
        sendMessage: builder.mutation({
            query: (message) => ({
                url: 'messages',
                method: 'POST',
                body: message,
            }),
            invalidatesTags: ['Message'],
        }),
    }),
});

export const { useGetMessagesQuery, useSendMessageMutation } = messagesApi;
