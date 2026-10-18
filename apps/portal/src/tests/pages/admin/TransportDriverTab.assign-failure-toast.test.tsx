import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mocks = vi.hoisted(() => ({
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  assign: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: { success: mocks.toastSuccess, error: mocks.toastError, info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn() }));

vi.mock('@/lib/api/transport', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/transport')>('@/lib/api/transport');
  return { ...actual, assignStudentToRoute: mocks.assign };
});

vi.mock('@/hooks/useStudents', () => ({
  useStudents: () => ({
    data: [{ id: 's1', first_name: 'Amina', last_name: 'Otieno', admission_number: 'A1' }],
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}));

vi.mock('@/hooks/useTransport', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useTransport')>();
  return {
    ...actual,
    useRouteAssignments: () => ({ data: [], error: null, refetch: vi.fn() }),
  };
});

vi.mock('@/pages/admin/RouteStopsDialog', () => ({ RouteStopsDialog: () => null }));

import { AssignStudentsDialog } from '@/pages/admin/TransportDriverTab';

describe('AssignStudentsDialog assign failure', () => {
  beforeEach(() => {
    mocks.toastError.mockClear();
    mocks.toastSuccess.mockClear();
    mocks.assign.mockReset();
  });

  it('shows exactly one failure toast (hook onError only)', async () => {
    const unhandled: unknown[] = [];
    const onUnhandled = (reason: unknown) => { unhandled.push(reason); };
    process.on('unhandledRejection', onUnhandled);
    mocks.assign.mockRejectedValue(new Error('route full'));
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <AssignStudentsDialog routeId="r1" routeName="Route A" onClose={vi.fn()} />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByText('Amina Otieno'));
    fireEvent.click(await screen.findByText(/Assign 1 Student/));

    await waitFor(() => expect(mocks.assign).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 50));
    expect(mocks.toastError).toHaveBeenCalledTimes(1);
    expect(mocks.toastError).toHaveBeenCalledWith('Failed to assign student: route full');
    process.off('unhandledRejection', onUnhandled);
    // The rejection is caught by the handler, not left floating.
    expect(unhandled).toEqual([]);
    // No success claim, and the selection is kept so the user can retry.
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
    expect(screen.getByText(/Assign 1 Student/)).toBeTruthy();
  });
});
