import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockCreateStaff = vi.fn();
const mockDeleteStaff = vi.fn();

vi.mock('@/lib/api/staff', () => ({
    createStaff: (...args: unknown[]) => mockCreateStaff(...args),
    deleteStaff: (...args: unknown[]) => mockDeleteStaff(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
    useAuth: () => ({
        profile: { id: 'admin-1', tenant_id: 'tenant-1' },
    }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
    requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
    logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('sonner', () => ({
    toast: { success: vi.fn(), error: vi.fn() },
}));

import { useCreateStaff, useDeleteStaff } from './staff-core';

describe('staff mutation cache invalidation', () => {
    let queryClient: QueryClient;
    let invalidate: ReturnType<typeof vi.spyOn>;
    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    beforeEach(() => {
        vi.clearAllMocks();
        queryClient = new QueryClient({
            defaultOptions: {
                queries: { retry: false },
                mutations: { retry: false },
            },
        });
        invalidate = vi.spyOn(queryClient, 'invalidateQueries');
        mockCreateStaff.mockResolvedValue({ id: 'staff-1' });
        mockDeleteStaff.mockResolvedValue(undefined);
    });

    it('refreshes Staff page statistics after creating a member', async () => {
        const { result } = renderHook(() => useCreateStaff(), { wrapper });

        await act(async () => {
            await result.current.mutateAsync({
                designation: 'Teacher',
            } as Parameters<typeof result.current.mutateAsync>[0]);
        });

        expect(invalidate).toHaveBeenCalledWith({ queryKey: ['staff-stats'] });
    });

    it('refreshes Staff page statistics after deleting a member', async () => {
        const { result } = renderHook(() => useDeleteStaff(), { wrapper });

        await act(async () => {
            await result.current.mutateAsync('staff-1');
        });

        expect(invalidate).toHaveBeenCalledWith({ queryKey: ['staff-stats'] });
    });
});
