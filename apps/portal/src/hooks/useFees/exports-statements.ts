/**
 * Fees - finance export and student statements
 */

import { useQuery } from '@tanstack/react-query';
import * as financialApi from '@/lib/api/financial';
import { useAuth } from '@/contexts/AuthContext';

export function useFinanceExportInvoices(dateRange?: { start?: string; end?: string }) {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['finance-export-invoices', profile?.school_id, dateRange?.start, dateRange?.end],
        queryFn: async () => {
            if (!profile?.school_id) return [];
            return (await financialApi.fetchInvoicesForExport({
                fromDate: dateRange?.start,
                toDate: dateRange?.end,
            })) || [];
        },
        enabled: !!profile?.school_id,
    });
}

export function useFinanceExportPayments(dateRange?: { start?: string; end?: string }) {
    const { profile } = useAuth();

    return useQuery({
        queryKey: ['finance-export-payments', profile?.school_id, dateRange?.start, dateRange?.end],
        queryFn: async () => {
            if (!profile?.school_id) return [];
            return (await financialApi.fetchPaymentsForExport({
                fromDate: dateRange?.start,
                toDate: dateRange?.end,
            })) || [];
        },
        enabled: !!profile?.school_id,
    });
}

export function useStudentStatement(studentId: string) {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['student-statement', studentId, profile?.school_id],
        queryFn: async () => {
            if (!studentId || !profile?.school_id) return null;
            return financialApi.fetchStudentStatement(studentId);
        },
        enabled: !!studentId && !!profile?.school_id,
    });
}

export function useStudentsForStatements() {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['students-for-statements', profile?.school_id],
        queryFn: async () => {
            if (!profile?.school_id) return [];
            return financialApi.fetchStudentsForStatements(profile.school_id);
        },
        enabled: !!profile?.school_id,
    });
}
