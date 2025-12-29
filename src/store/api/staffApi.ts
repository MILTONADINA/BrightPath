/**
 * Staff API (RTK Query)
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
        } else if (method === 'PATCH') {
            const id = path[1];
            const { data, error } = await query.update(body).eq('id', id).select();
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

export const staffApi = createApi({
    reducerPath: 'staffApi',
    baseQuery: supabaseBaseQuery,
    tagTypes: ['Staff'],
    endpoints: (builder) => ({
        getStaff: builder.query({
            query: ({ organizationId }) => ({
                url: `staff?organization_id=eq.${organizationId}`,
                method: 'GET',
            }),
            providesTags: ['Staff'],
        }),
        createStaff: builder.mutation({
            query: (staff) => ({
                url: 'staff',
                method: 'POST',
                body: staff,
            }),
            invalidatesTags: ['Staff'],
        }),
        updateStaff: builder.mutation({
            query: ({ id, data }) => ({
                url: `staff/${id}`,
                method: 'PATCH',
                body: data,
            }),
            invalidatesTags: ['Staff'],
        }),
    }),
});

export const { useGetStaffQuery, useCreateStaffMutation, useUpdateStaffMutation } = staffApi;
