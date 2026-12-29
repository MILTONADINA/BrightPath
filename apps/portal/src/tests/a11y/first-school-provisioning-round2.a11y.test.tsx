import type { ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProvisioningStatusPage from '@/pages/platform/tenant-lifecycle/ProvisioningStatusPage';
import { mountGuarded } from '../unsaved-input/guard-test-helper';
import { expectFocusNotSuppressed, wcagAxe } from './g56-helpers';
import { emittable } from '@/tests/support/capability-stand-in';
const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOffline', () => ({ useNetworkStatus: () => ({ isOnline: true }) }));
vi.mock('@/components/web-session/useStepUp', () => ({ useStepUp: () => ({ runWithStepUp: vi.fn() }) }));
// Route body only: the shared application shell has separate ownership.
vi.mock('@/components/DashboardLayout', () => ({ DashboardLayout: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
// The page links a confirmed tenant to its own pages for an operator who holds their capabilities.
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (id: string) => emittable(['BP-SAAS-ACTIVATE-001', 'BP-TENANT-RESTRICT-001']).has(id),
}));
beforeEach(() => { api.get.mockReset(); });
it('provisioning empty state: heading, form names, exact keyboard order, focus visibility and axe', async () => {
  const { container } = mountGuarded(<ProvisioningStatusPage />);
  expect(screen.getByRole('heading', { level: 1, name: 'Provisioning status' })).toBeInTheDocument();
  expect(screen.getByText('No provisioning request is selected. Send a request or look one up by its reference.')).toBeInTheDocument();
  expect(screen.getByRole('form', { name: 'New provisioning request' })).toBeInTheDocument();
  expect(await wcagAxe(container)).toHaveNoViolations();
  const user = userEvent.setup();
  for (const name of ['Request reference', 'Owner work email', 'Country code', 'Institution type', 'School name']) {
    await user.tab();
    const input = screen.getByRole('textbox', { name: new RegExp(`^${name}`) });
    expect(input).toHaveFocus(); expectFocusNotSuppressed(input);
  }
});
for (const state of ['loading', 'error', 'populated']) {
  it(`provisioning ${state} state is announced, named and axe-clean`, async () => {
    if (state === 'loading') api.get.mockReturnValue(new Promise(() => undefined));
    if (state === 'error') api.get.mockRejectedValue({ response: { status: 422, data: { error: { code: 'VALIDATION.FAILED' } } } });
    if (state === 'populated') api.get.mockResolvedValue({ data: { state: 'COMMITTED', tenant_id: 'tenant-1', organization_ids: ['school-1'], recovery_hint: null, owner_state: 'INVITED_NOT_ACCEPTED', owner_invitation_expires_at: null } });
    const { container } = mountGuarded(<ProvisioningStatusPage />);
    fireEvent.change(screen.getByLabelText('Request reference'), { target: { value: '11111111-1111-4111-8111-111111111111' } });
    fireEvent.click(screen.getByRole('button', { name: 'Look up' }));
    if (state === 'loading') expect(await screen.findByText('Checking provisioning status')).toBeInTheDocument();
    if (state === 'error') {
      const alert = await screen.findByRole('alert');
      await waitFor(() => expect(alert).toHaveFocus());
      expect(alert).toHaveTextContent('Some details are not valid. Nothing was created. Check the fields and send again.');
    }
    if (state === 'populated') {
      expect(await screen.findByRole('region', { name: 'Provisioning status' })).toBeInTheDocument();
      expect(screen.getByText('Setup is confirmed. One school and a pending subscription exist.')).toBeInTheDocument();
      expect(screen.getByText('Owner invited, not yet accepted. Nobody can use this school until the owner accepts.')).toBeInTheDocument();
    }
    expect(await wcagAxe(container)).toHaveNoViolations();
  });
}
