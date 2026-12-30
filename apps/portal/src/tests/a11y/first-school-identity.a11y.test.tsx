import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import IdentityInvitationsPage from '@/pages/identity/IdentityInvitationsPage';
import { InviteStaffForm } from '@/components/identity/InviteStaffForm';
import { mountGuarded } from '../unsaved-input/guard-test-helper';
import { expectFocusNotSuppressed, reachedByTab, wcagAxe } from './g56-helpers';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({
  profile: { organization_id: 'school-1', school_id: null }, grantSchools: [],
  getCurrentTenantId: () => 'tenant-1', isLoading: false, refreshUserData: vi.fn(),
}) }));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ locale: { code: 'en', timezone: 'Africa/Nairobi' } }) }));

describe('/identity/invitations automated accessibility', () => {
  it('renders the enabled page with labelled keyboard-operable fields and validation feedback', async () => {
    const client = new QueryClient();
    const { container } = mountGuarded(<QueryClientProvider client={client}><IdentityInvitationsPage /></QueryClientProvider>);
    expect(screen.getByRole('heading', { name: 'Invite staff' })).toBeInTheDocument();
    expect(await wcagAxe(container)).toHaveNoViolations();
    const email = screen.getByRole('textbox', { name: /Email address/ });
    expect(await reachedByTab(email)).toBe(true);
    expectFocusNotSuppressed(email);
    fireEvent.click(screen.getByRole('button', { name: 'Send invitation' }));
    expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(await wcagAxe(container)).toHaveNoViolations();
  });

  for (const kind of ['loading', 'empty', 'denied', 'offline'] as const) {
    it(`${kind} state is accessible`, async () => {
      const { container } = mountGuarded(<InviteStaffForm
        state={{ kind }} online={kind !== 'offline'} submitting={false} result={null}
        onSubmit={vi.fn()} onRevoke={vi.fn()}
      />);
      expect(screen.getByRole('heading', { name: 'Invite staff' })).toBeInTheDocument();
      expect(await wcagAxe(container)).toHaveNoViolations();
    });
  }
});
