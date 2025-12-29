/**
 * Fees API (RTK Query)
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

export const feesApi = createApi({
    reducerPath: 'feesApi',
    baseQuery: supabaseBaseQuery,
    tagTypes: ['Invoice', 'Payment'],
    endpoints: (builder) => ({
        getInvoices: builder.query({
            query: ({ studentId }) => ({
                url: `invoices?student_id=eq.${studentId}`,
                method: 'GET',
            }),
            providesTags: ['Invoice'],
        }),
        createInvoice: builder.mutation({
            query: (invoice) => ({
                url: 'invoices',
                method: 'POST',
                body: invoice,
            }),
            invalidatesTags: ['Invoice'],
        }),
        recordPayment: builder.mutation({
            query: (payment) => ({
                url: 'payments',
                method: 'POST',
                body: payment,
            }),
            invalidatesTags: ['Payment', 'Invoice'],
        }),
    }),
});

export const { useGetInvoicesQuery, useCreateInvoiceMutation, useRecordPaymentMutation } = feesApi;
