import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PlatformGrantsPage from '@/pages/platform/platform-grants/PlatformGrantsPage';
import { leaveEditor, mountGuarded, unloadPrevented } from './guard-test-helper';
import { emittable } from '@/tests/support/capability-stand-in';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({ runWithStepUp: (_purpose: string, action: () => Promise<unknown>) => action() }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', fetchedAtMs: Date.now(), admitted: emittable(['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001']) }),
}));
const person = '22222222-2222-4222-8222-222222222222';
const grant = '33333333-3333-4333-8333-333333333333';
beforeEach(() => { api.post.mockReset(); });

for (const action of ['issue', 'revoke']) {
  it(`${action}: refusal retains the whole draft, Stay intercepts leave, receipt releases`, async () => {
    api.post.mockRejectedValueOnce(new Error('Refused')).mockResolvedValueOnce({ data: { id: grant, state: action === 'issue' ? 'ACTIVE' : 'REVOKED' } });
    mountGuarded(<QueryClientProvider client={new QueryClient()}><PlatformGrantsPage /></QueryClientProvider>);
    const id = screen.getByLabelText(action === 'issue' ? /^Recipient profile ID/ : /^Platform grant ID/);
    const reason = screen.getByLabelText(action === 'issue' ? 'Grant reason (optional)' : 'Removal reason (optional)');
    fireEvent.change(id, { target: { value: action === 'issue' ? person : grant } });
    fireEvent.change(reason, { target: { value: 'Keep this reason' } });
    expect(unloadPrevented()).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: action === 'issue' ? 'Grant platform access' : 'Remove platform access' }));
    await screen.findByRole('button', { name: 'Retry same request' });
    expect(reason).toHaveValue('Keep this reason');
    leaveEditor();
    fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Stay on this page' })).not.toBeInTheDocument());
    expect(id).toHaveValue(action === 'issue' ? person : grant);
    expect(unloadPrevented()).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Retry same request' }));
    await screen.findByText(action === 'issue' ? /Platform access granted\./ : /Platform access removed\./);
    expect(api.post.mock.calls[1]).toEqual(api.post.mock.calls[0]);
    await waitFor(() => expect(unloadPrevented()).toBe(false));
    leaveEditor();
    expect(await screen.findByText('Destination')).toBeInTheDocument();
  });
}
