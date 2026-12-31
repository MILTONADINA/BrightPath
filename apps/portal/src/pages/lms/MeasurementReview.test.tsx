import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { it, expect, vi } from 'vitest';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { sharedRoutes } from '@/routes/shared.routes';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { emittable } from '@/tests/support/capability-stand-in';

vi.mock('@/components/auth-ceremonies/mfa/SignInMfaStep', () => ({
  SignInMfaStep: ({ onElevated }: { onElevated: () => void }) =>
    <button onClick={onElevated}>Confirm factor</button>,
}));
const roles: { role: string }[] = [];
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const projection = vi.hoisted(() => vi.fn());
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: projection } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: http }));
vi.mock('@/components/layout/RoleBasedLayout', async () => ({
  RoleBasedLayout: (await import('react-router-dom')).Outlet,
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: '00000000-0000-4000-8000-000000000001', school_id: null },
    roles: roles,
    grantSchools: [],
    isLoading: false,
    hasRole: (role: string) => roles.some((held) => held.role === role),
    hasAnyRole: () => false,
  }),
}));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({
    isLoading: false, error: null, refetch: vi.fn(), shouldRedirect: false, redirectPath: null,
  }),
}));
vi.mock('@/lib/api/profile', () => ({
  fetchPasswordChangeStatus: vi.fn(async () => ({ must_change_password: false })),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => false }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn(async () => undefined) }));

function Menu() {
  return useRoutes([{ path: '/', element: <AppSidebar /> }, ...sharedRoutes]);
}
async function openReview() {
  __resetProjectionStoreForTests();
  const ids = emittable(['lms.measurement.evidence.record']);
  projection.mockResolvedValue({ data: {
    release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
    items: [...ids].map(operation_id => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
    meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
  } });
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><Menu /></MemoryRouter></QueryClientProvider>);
  await userEvent.click(await screen.findByRole('link', { name: /Measurement evidence/i }));
}
const path = '/lms/measurement-evidence';
it('AC1 records a selected run from the menu and retries the same intent', async () => {
  const runId = crypto.randomUUID();
  http.get.mockResolvedValueOnce({data:{items:[{runId,journey:'Reading',device:'Test phone',network:'Slow network',artifactHash:'a'.repeat(64)}],nextAfter:null}});
  http.post.mockRejectedValueOnce(new Error()).mockResolvedValueOnce({data:{version:1,id:crypto.randomUUID(),supersedesId:null}});
  await openReview();
  await userEvent.click(await screen.findByRole('radio',{name:/Reading/}));
  expect(http.get).toHaveBeenCalledWith(path);
  await userEvent.type(screen.getByLabelText(/Reason/),'Reviewed');
  await userEvent.click(screen.getByRole('button',{name:'Record evidence'}));
  await userEvent.click(await screen.findByRole('button',{name:'Retry same request'}));
  expect(await screen.findByText(/Recorded version 1/)).toBeInTheDocument();
  const intentId: string = http.post.mock.calls[0][1].intentId;
  expect(intentId).toMatch(/^[a-f0-9-]{36}$/);
  expect(http.post).toHaveBeenCalledWith(path,{runId,intentId,reason:'Reviewed'},{headers:{'Idempotency-Key':intentId}});
  expect(http.post.mock.calls[1]).toEqual(http.post.mock.calls[0]);
});
it('AC1 sends once on double press and once more with the same intent after step-up', async () => {
  http.post.mockClear();
  const runId = crypto.randomUUID();
  http.get.mockResolvedValueOnce({data:{items:[{runId,journey:'Reading',device:'Test phone',network:'Slow network',artifactHash:'a'.repeat(64)}],nextAfter:null}});
  http.post.mockRejectedValueOnce({response:{status:403,data:{error:{code:'SECURITY.STEP_UP.REQUIRED'}}}})
    .mockResolvedValueOnce({data:{version:1,id:crypto.randomUUID()}});
  await openReview();
  await userEvent.click(await screen.findByRole('radio',{name:/Reading/}));
  await userEvent.type(screen.getByLabelText(/Reason/),'Reviewed');
  await userEvent.dblClick(screen.getByRole('button',{name:'Record evidence'}));
  expect(http.post).toHaveBeenCalledTimes(1);
  await userEvent.click(await screen.findByText('Confirm factor'));
  expect(await screen.findByText(/Recorded version 1/)).toBeInTheDocument();
  expect(http.post).toHaveBeenCalledTimes(2);
  expect(http.post.mock.calls[1]).toEqual(http.post.mock.calls[0]);
});
it('AC2 shows a refusal without a write control', async () => {
  http.get.mockRejectedValueOnce({response:{status:403}});
  await openReview();
  expect(await screen.findByRole('alert')).toHaveTextContent(/named approver/i);
  expect(screen.queryByText('Record evidence')).not.toBeInTheDocument();
});
