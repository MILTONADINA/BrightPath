/**
 * React Query Hooks for Report Cards
 * Uses lib/api/reports.ts abstraction
 */

import { useQuery } from '@tanstack/react-query';
import * as reportsApi from '@/lib/api/reports';

export type {
    AttendanceReport,
    FinancialReport,
} from '@/lib/api/reports';

export function useFinancialReport(organizationId: string, startDate: string, endDate: string) {
    return useQuery({
        queryKey: ['financial-report', organizationId, startDate, endDate],
        queryFn: () => reportsApi.generateFinancialReport(organizationId, startDate, endDate),
        enabled: !!organizationId && !!startDate && !!endDate,
    });
}

export { exportToCSV } from '@/lib/api/reports';
