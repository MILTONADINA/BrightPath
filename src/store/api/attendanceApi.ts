/**
 * Attendance API (RTK Query)
 */

import { createApi } from '@reduxjs/toolkit/query/react';
import { supabase } from '@/integrations/supabase/client';

interface SupabaseQueryArgs {
    url: string;
    method: 'GET' | 'POST' | 'PUT' | 'DELETE';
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
            const { data, error } = await query.insert(body as Record<string, unknown>).select();
            if (error) throw error;
            return { data };
        }
        return { data: null };
    } catch (error) {
        return {
            error: {
                status: 'CUSTOM_ERROR',
                error: error instanceof Error ? error.message : 'Unknown error',
            },
        };
    }
};

export const attendanceApi = createApi({
    reducerPath: 'attendanceApi',
    baseQuery: supabaseBaseQuery,
    tagTypes: ['Attendance'],
    endpoints: (builder) => ({
        getAttendance: builder.query({
            query: ({ classId, date }) => ({
                url: `attendance_entries?class_id=eq.${classId}&date=eq.${date}`,
                method: 'GET',
            }),
            providesTags: ['Attendance'],
        }),
        markAttendance: builder.mutation({
            query: (entries) => ({
                url: 'attendance_entries',
                method: 'POST',
                body: entries,
            }),
            invalidatesTags: ['Attendance'],
        }),
    }),
});

export const { useGetAttendanceQuery, useMarkAttendanceMutation } = attendanceApi;
