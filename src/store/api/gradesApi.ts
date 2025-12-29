/**
 * Grades API (RTK Query)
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
        } else if (method === 'DELETE') {
            const id = path[1];
            const { error } = await query.delete().eq('id', id);
            if (error) throw error;
            return { data: null };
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

export const gradesApi = createApi({
    reducerPath: 'gradesApi',
    baseQuery: supabaseBaseQuery,
    tagTypes: ['Grade'],
    endpoints: (builder) => ({
        getGrades: builder.query({
            query: ({ studentId }) => ({
                url: `grades?student_id=eq.${studentId}`,
                method: 'GET',
            }),
            providesTags: ['Grade'],
        }),
        createGrade: builder.mutation({
            query: (grade) => ({
                url: 'grades',
                method: 'POST',
                body: grade,
            }),
            invalidatesTags: ['Grade'],
        }),
        updateGrade: builder.mutation({
            query: ({ id, data }) => ({
                url: `grades/${id}`,
                method: 'PATCH',
                body: data,
            }),
            invalidatesTags: ['Grade'],
        }),
    }),
});

export const { useGetGradesQuery, useCreateGradeMutation, useUpdateGradeMutation } = gradesApi;
