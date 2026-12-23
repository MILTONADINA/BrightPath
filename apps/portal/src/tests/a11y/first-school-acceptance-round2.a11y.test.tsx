import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AcceptInvitation from '@/pages/AcceptInvitation';
import IdentityAcceptInvitationPage from '@/pages/identity/IdentityAcceptInvitationPage';
import { IDENTITY_COPY } from '@/components/identity/identity-copy';
import { mountGuarded } from '../unsaved-input/guard-test-helper';
import { expectFocusNotSuppressed, reachedByTab, wcagAxe } from './g56-helpers';
const api = vi.hoisted(() => ({ accept: vi.fn() }));
vi.mock('@/lib/api/identity/identity-api', async (original) => ({
  ...(await original<typeof import('@/lib/api/identity/identity-api')>()), acceptIdentityInvitation: api.accept,
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ refreshUserData: async () => undefined }) }));
vi.mock('@/lib/api/auth/web-session', async (original) => ({
  ...(await original<typeof import('@/lib/api/auth/web-session')>()),
  currentWebSessionPrincipal: () => ({ tenantId: 'tenant-1' }),
}));
const artifact = 'a'.repeat(64);
beforeEach(() => { api.accept.mockReset(); });
function show(initial: string) {
  return mountGuarded(<QueryClientProvider client={new QueryClient()}><Routes>
    <Route path="/accept" element={<AcceptInvitation />} />
    <Route path="/accept-invitation" element={<AcceptInvitation />} />
    <Route path="/accept-invitation/:token" element={<AcceptInvitation />} />
    <Route path="/identity/accept" element={<IdentityAcceptInvitationPage />} />
  </Routes></QueryClientProvider>, '/*', initial);
}
for (const initial of [`/accept#t=${artifact}`, `/accept-invitation?token=${artifact}`, `/accept-invitation/${artifact}`, `/identity/accept#t=${artifact}`]) {
  it(`invitation landing ${initial.split(/[?#]/)[0]} has named keyboard action and axe coverage`, async () => {
    const { container } = show(initial);
    expect(await screen.findByRole('heading', { level: 1, name: 'Accept invitation' })).toBeInTheDocument();
    const accept = screen.getByRole('button', { name: 'Accept invitation' });
    expect(await reachedByTab(accept)).toBe(true); expectFocusNotSuppressed(accept);
    expect(await wcagAxe(container)).toHaveNoViolations();
  });
}
it('missing invitation (empty state) is one announced refusal without a dead action', async () => {
  const { container } = show('/identity/accept');
  expect(screen.getByRole('heading', { name: 'Accept invitation' })).toBeInTheDocument();
  expect(screen.getByText(IDENTITY_COPY.invitationRefused)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Accept invitation' })).not.toBeInTheDocument();
  expect(await wcagAxe(container)).toHaveNoViolations();
});
it('in-flight acceptance exposes busy status and disables the action', async () => {
  api.accept.mockReturnValue(new Promise(() => undefined));
  const { container } = show(`/identity/accept#t=${artifact}`);
  fireEvent.click(screen.getByRole('button', { name: 'Accept invitation' }));
  const action = screen.getByRole('button', { name: 'Accept invitation' });
  await waitFor(() => expect(action).toHaveAttribute('aria-busy', 'true'));
  expect(action).toBeDisabled();
  expect(screen.getByText(IDENTITY_COPY.accept.pending)).toBeInTheDocument();
  expect(await wcagAxe(container)).toHaveNoViolations();
});
it('server refusal is announced and never offers an accepted continuation', async () => {
  api.accept.mockRejectedValue({ response: { status: 422, data: { error: { code: 'INVITATION.INVALID' } } } });
  const { container } = show(`/identity/accept#t=${artifact}`);
  fireEvent.click(screen.getByRole('button', { name: 'Accept invitation' }));
  expect(await screen.findByText(IDENTITY_COPY.invitationRefused)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
  expect(await wcagAxe(container)).toHaveNoViolations();
});
it('accepted (populated) state exposes a keyboard continuation and success text', async () => {
  api.accept.mockResolvedValue({});
  const { container } = show(`/identity/accept#t=${artifact}`);
  fireEvent.click(screen.getByRole('button', { name: 'Accept invitation' }));
  const next = await screen.findByRole('button', { name: 'Continue' });
  expect(screen.getByText(IDENTITY_COPY.accept.accepted)).toBeInTheDocument();
  expect(await reachedByTab(next)).toBe(true); expectFocusNotSuppressed(next);
  expect(await wcagAxe(container)).toHaveNoViolations();
});
it('setup invitation exposes labelled credentials in keyboard order, including validation errors', async () => {
  const { container } = show(`/identity/accept#t=${artifact}&purpose=setup`);
  expect(screen.getByRole('heading', { name: 'Set your password and join' })).toBeInTheDocument();
  const user = userEvent.setup();
  for (const label of ['Your email address', 'Create password', 'Confirm password']) {
    await user.tab(); expect(screen.getByLabelText(new RegExp(`^${label}`))).toHaveFocus();
  }
  fireEvent.click(screen.getByRole('button', { name: 'Set password & accept invitation' }));
  expect(screen.getByLabelText(/^Your email address/)).toHaveAttribute('aria-invalid', 'true');
  expect(await wcagAxe(container)).toHaveNoViolations();
});
