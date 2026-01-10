/**
 * React Query Hooks for Report Cards
 * Uses lib/api/reports.ts abstraction
 */

import { useQuery } from '@tanstack/react-query';
import * as reportsApi from '@/lib/api/reports';

export type {
    AcademicPerformanceReport,
    AttendanceReport,
    FinancialReport,
} from '@/lib/api/reports';

export function useClassPerformanceReport(classId: string, termId: string) {
    return useQuery({
        queryKey: ['class-performance', classId, termId],
        queryFn: () => reportsApi.generateClassPerformanceReport(classId, termId),
        enabled: !!classId && !!termId,
    });
}

export function useStudentAttendanceReport(studentId: string, startDate: string, endDate: string) {
    return useQuery({
        queryKey: ['attendance-report', studentId, startDate, endDate],
        queryFn: () => reportsApi.generateStudentAttendanceReport(studentId, startDate, endDate),
        enabled: !!studentId && !!startDate && !!endDate,
    });
}

export function useFinancialReport(organizationId: string, startDate: string, endDate: string) {
    return useQuery({
        queryKey: ['financial-report', organizationId, startDate, endDate],
        queryFn: () => reportsApi.generateFinancialReport(organizationId, startDate, endDate),
        enabled: !!organizationId && !!startDate && !!endDate,
    });
}

export { exportToCSV } from '@/lib/api/reports';
