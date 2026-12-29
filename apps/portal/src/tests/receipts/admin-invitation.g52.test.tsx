/** G5.2 / INV-VERIFY-191: real operator page and client, transport stub only. */
import { webcrypto, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { URL as NodeURL } from 'node:url';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const api = vi.hoisted(() => ({ backendApi: { post: vi.fn() } }));
const session = vi.hoisted(() => ({ projection: { status: 'loading' } as unknown }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({
  profile: { id: 'u1', tenant_id: null }, roles: [{ role: 'platform_admin' }], hasRole: () => true,
}) }));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => false }) }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => session.projection,
}));
const broker = vi.hoisted(() => ({ withStepUp: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => api);
vi.mock('@/lib/web-session/step-up-broker', () => broker);
import AdministratorInvitationPage from '@/pages/identity/AdministratorInvitationPage';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { useCapabilities } from '@/hooks/useCapabilities/useCapabilities';
import { emittable } from '@/tests/support/capability-stand-in';

const TENANT = '00000000-0000-4000-8000-000000000001';
const SCHOOL = '00000000-0000-4000-8000-000000000002';
const RECEIPT = { data: { id: 'invitation-1', state: 'pending', version: 1,
  expires_at: '2026-12-28T12:00:00Z', setup_link: 'https://example.org/identity/accept#test-link-1', link_shown: true } };
const post = api.backendApi.post;
const answered = (status: number, data: unknown = {}) => ({ response: { status, data } });
const digest = (value: unknown) => `sha256:${createHash('sha256').update(JSON.stringify(value)).digest('hex')}`;
function fill() {
  // Feature 41 FR-010.b: the tenant and school arrive as navigation state; neither is typed.
  render(
    <MemoryRouter initialEntries={[{ pathname: '/platform-admin/administrator-invitations', state: { tenantId: TENANT, schoolId: SCHOOL } }]}>
      <AdministratorInvitationPage />
    </MemoryRouter>,
  );
  fireEvent.change(screen.getByLabelText(/Administrator email/), { target: { value: 'admin@example.org' } });
}
const send = () => fireEvent.click(screen.getByRole('button', { name: 'Invite administrator' }));

describe('operator administrator invitation receipt', () => {
  beforeEach(() => {
    vi.stubGlobal('crypto', webcrypto);
    post.mockReset();
    broker.withStepUp.mockReset().mockImplementation((_purpose, run) => run());
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  });
  it('mounts the operator route behind the operator operation alone, never the school requirement or a role label', () => {
    // BP-INVITATION-ISSUE-001 is held by school_administrator and never by platform_operator
    // (first-school-role.catalogue.ts), so the page is bound to the operator's own route
    // operation and platform_admin route ownership does not open it (INV-AUTHZ-343).
    const page = '/platform-admin/administrator-invitations';
    const holder = { status: 'ready' as const, admitted: emittable(['BP-INVITATION-ISSUE-001']), fetchedAtMs: Date.now() };
    expect(routeAdmittedByGrant('/identity/invitations', holder)).toBe(true);
    expect(routeAdmittedByGrant(page, holder)).toBe(false);
    expect(NAV_OPERATION_BINDINGS[page]).toBe('identity.platform_administrator.invitation_issue');
    // The signed-in user is a platform_admin label holder whose projection is `holder`.
    session.projection = holder;
    const { result } = renderHook(() => useCapabilities(), {
      wrapper: ({ children }) => <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>,
    });
    expect(result.current.canAccessRoute('/platform-admin/tenants')).toBe(true);
    expect(result.current.canAccessRoute(page)).toBe(false);
    const routes = readFileSync(new NodeURL('../../routes/identity.routes.tsx', import.meta.url), 'utf8');
    expect(routes).toContain('rbacRoute("/platform-admin/administrator-invitations", AdministratorInvitationPage)');
    const lifecycle = readFileSync(new NodeURL('../../pages/tenancy-lifecycle/platform/PlatformTenantLifecyclePage.tsx', import.meta.url), 'utf8');
    // FR-010.b: no link from a page that holds no school id.
    expect(lifecycle).not.toContain('to="/platform-admin/administrator-invitations"');
  });
  it('sends exact tenant, school and fixed-role DTO with the server-compatible bound elevation; waits for a receipt', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    post.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    fill(); send(); send();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Invitation recorded.')).not.toBeInTheDocument();
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe(`/platform/tenants/${TENANT}/administrator-invitations`);
    expect(body).toEqual({ intent_id: expect.any(String), leaf_school_id: SCHOOL, contact_email: 'admin@example.org' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    const operation = 'identity.platform_administrator.invitation_issue';
    expect(broker.withStepUp).toHaveBeenCalledWith('PLATFORM_ROLE_GRANT', expect.any(Function), {
      idempotencyKey: digest([operation, body.intent_id]),
      evidenceDigest: digest({ operation, tenant_id: TENANT, ...body }),
    });
    await act(async () => resolve(RECEIPT));
    expect(await screen.findByText('Invitation recorded.')).toBeInTheDocument();
    expect(screen.getByDisplayValue(RECEIPT.data.setup_link)).toBeInTheDocument();
    expect(screen.getByText(/2026-12-28T12:00:00Z/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Hide/ }));
    expect(screen.queryByDisplayValue(RECEIPT.data.setup_link)).not.toBeInTheDocument();
  });
  it.each([
    ['lost answer', new Error('Network Error')],
    ['server error', answered(503)],
    ['timeout', answered(408)],
    ['rate limit', answered(429)],
    ['coded server error', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
  ])('%s is unknown and explicit retry keeps the exact request', async (_label, error) => {
    post.mockRejectedValueOnce(error).mockResolvedValueOnce(RECEIPT);
    fill(); send();
    expect(await screen.findByText(/could not confirm whether the invitation was recorded/)).toBeInTheDocument();
    expect(screen.queryByText('Invitation recorded.')).not.toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText(/Administrator email/)).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry same invitation' }));
    expect(await screen.findByText('Invitation recorded.')).toBeInTheDocument();
    expect(post.mock.calls[1][1]).toEqual(post.mock.calls[0][1]);
    expect(post.mock.calls[1][2].headers['Idempotency-Key']).toBe(post.mock.calls[0][2].headers['Idempotency-Key']);
  });
  it('coded refusal is not success, does not expose backend text, and rotates the next intent', async () => {
    post.mockRejectedValueOnce(answered(403, { error: { code: 'ACCESS.AUTHORITY.DENIED', message: 'private reason' } }))
      .mockResolvedValueOnce(RECEIPT);
    fill(); send();
    expect(await screen.findByText(/Invitation not recorded/)).toBeInTheDocument();
    expect(screen.queryByText(/private reason/)).not.toBeInTheDocument();
    send();
    expect(await screen.findByText('Invitation recorded.')).toBeInTheDocument();
    expect(post.mock.calls[1][1].intent_id).not.toBe(post.mock.calls[0][1].intent_id);
  });
  it('blocks offline and invalid inputs without queueing', async () => {
    fill();
    fireEvent.change(screen.getByLabelText(/Administrator email/), { target: { value: 'invalid' } });
    expect(screen.getByRole('button', { name: 'Invite administrator' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Administrator email/), { target: { value: 'admin@example.org' } });
    await act(async () => {
      Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByRole('button', { name: 'Invite administrator' })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });
  it('never invents a one-time link when an intent replay returns only the receipt', async () => {
    post.mockResolvedValueOnce({ data: { id: 'invitation-1', state: 'pending', version: 1,
      expires_at: RECEIPT.data.expires_at, link_shown: false } });
    fill(); send();
    expect(await screen.findByText('Invitation recorded.')).toBeInTheDocument();
    expect(screen.queryByDisplayValue(RECEIPT.data.setup_link)).not.toBeInTheDocument();
    expect(screen.getByTestId('identity-invite-link-gone')).toBeInTheDocument();
  });
});
