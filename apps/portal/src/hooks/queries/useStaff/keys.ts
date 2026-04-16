/**
 * Staff - query keys
 */

import type { StaffListParams } from '@/lib/api/staff';

export const staffKeys = {
    all: ['staff'] as const,
    lists: () => [...staffKeys.all, 'list'] as const,
    list: (params: StaffListParams) => [...staffKeys.lists(), params] as const,
    details: () => [...staffKeys.all, 'detail'] as const,
    detail: (id: string) => [...staffKeys.details(), id] as const,
    assignments: (staffId: string, yearId?: string) =>
        [...staffKeys.all, 'assignments', staffId, yearId] as const,
    leaveRequests: (params: Record<string, unknown>) => [...staffKeys.all, 'leave', params] as const,
    leaveBalance: (staffId: string, year: number) =>
        [...staffKeys.all, 'balance', staffId, year] as const,
    stats: (orgId?: string) => [...staffKeys.all, 'stats', orgId] as const,
};
