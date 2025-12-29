/**
 * Students API (RTK Query)
 * Blueprint Requirement: RTK Query for API caching (Line 46)
 */

import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { supabase } from '@/integrations/supabase/client';

interface Student {
    id: string;
    organization_id: string;
    admission_number: string;
    full_name: string;
    date_of_birth?: string;
    gender?: string;
    current_class?: string;
    created_at: string;
    updated_at: string;
}

interface SupabaseQueryArgs {
    url: string;
    method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
    body?: Record<string, unknown>;
}

// Custom base query that uses Supabase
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

export const studentsApi = createApi({
    reducerPath: 'studentsApi',
    baseQuery: supabaseBaseQuery,
    tagTypes: ['Student'],
    endpoints: (builder) => ({
        // Get all students for organization
        getStudents: builder.query<Student[], { organizationId: string }>({
            query: ({ organizationId }) => ({
                url: `students?organization_id=eq.${organizationId}`,
                method: 'GET',
            }),
            providesTags: ['Student'],
        }),

        // Get single student
        getStudent: builder.query<Student, string>({
            query: (id) => ({
                url: `students/${id}`,
                method: 'GET',
            }),
            providesTags: ['Student'],
        }),

        // Create student
        createStudent: builder.mutation<Student, Partial<Student>>({
            query: (student) => ({
                url: 'students',
                method: 'POST',
                body: student,
            }),
            invalidatesTags: ['Student'],
        }),

        // Update student
        updateStudent: builder.mutation<Student, { id: string; data: Partial<Student> }>({
            query: ({ id, data }) => ({
                url: `students/${id}`,
                method: 'PATCH',
                body: data,
            }),
            invalidatesTags: ['Student'],
        }),

        // Delete student
        deleteStudent: builder.mutation<void, string>({
            query: (id) => ({
                url: `students/${id}`,
                method: 'DELETE',
            }),
            invalidatesTags: ['Student'],
        }),
    }),
});

export const {
    useGetStudentsQuery,
    useGetStudentQuery,
    useCreateStudentMutation,
    useUpdateStudentMutation,
    useDeleteStudentMutation,
} = studentsApi;
