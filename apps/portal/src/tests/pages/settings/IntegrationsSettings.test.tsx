import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

/**
 * Feature 73 [View: Portal integrations settings]: loading, empty, error with
 * retry, denied, offline, candidate without controls, backend-issued connect
 * redirect, disconnect confirmation naming the effect, and focus return.
 */

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }));
const net = vi.hoisted(() => ({ online: true }));
const nav = vi.hoisted(() => ({ assign: vi.fn() }));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => net.online }));
vi.mock('@/pages/settings/integrations-settings/integrations-settings-api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/pages/settings/integrations-settings/integrations-settings-api')>();
  return { ...actual, followBackendRedirect: (url: string) => nav.assign(url) };
});

import IntegrationsSettings from '@/pages/settings/IntegrationsSettings';

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/settings/integrations?status=connected&token=leak']}>
        <IntegrationsSettings />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const zoomSandbox = { id: 'i1', provider: 'zoom', is_active: false, custody_status: 'SANDBOX' };
const teamsLive = { id: 'i2', provider: 'microsoft_teams', is_active: true, custody_status: 'ENABLED' };
const classroomCandidate = { id: 'i3', provider: 'google_classroom', is_active: false, custody_status: null };

function httpError(status: number, code?: string) {
  return Object.assign(new Error('http'), { response: { status, data: code ? { error: { code } } : {} } });
}

describe('IntegrationsSettings', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    nav.assign.mockReset();
    net.online = true;
  });

  it('shows a loading skeleton while the list is pending', () => {
    api.get.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByTestId('integrations-loading')).toBeInTheDocument();
  });

  it('shows the empty text when the school has no integrations', async () => {
    api.get.mockResolvedValue({ data: [] });
    renderPage();
    expect(await screen.findByText('No integrations are available for your school')).toBeInTheDocument();
  });

  it('treats a release-disabled list as undiscoverable (empty, no provider named)', async () => {
    api.get.mockRejectedValue(httpError(404, 'RELEASE.OPERATION.DISABLED'));
    renderPage();
    expect(await screen.findByText('No integrations are available for your school')).toBeInTheDocument();
    expect(screen.queryByText(/zoom|teams|classroom/i)).toBeNull();
  });

  it('shows an error alert with a working retry', async () => {
    api.get.mockRejectedValueOnce(httpError(500)).mockResolvedValueOnce({ data: [zoomSandbox] });
    renderPage();
    const alert = await screen.findByRole('alert');
    await userEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Zoom')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('shows the denied page for a role without the capability', async () => {
    api.get.mockRejectedValue(httpError(403, 'AUTH.FORBIDDEN'));
    renderPage();
    expect(await screen.findByText('You do not have access to integration settings')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /connect/i })).toBeNull();
  });

  it('labels every status with text and gives a candidate no connect or enable control', async () => {
    api.get.mockResolvedValue({ data: [zoomSandbox, teamsLive, classroomCandidate] });
    renderPage();
    expect(await screen.findByText('Not configured')).toBeInTheDocument();
    expect(screen.getByText('Live')).toBeInTheDocument();
    expect(screen.getByText('Candidate (no approved contract)')).toBeInTheDocument();
    expect(screen.getByText('Not available for your school')).toBeInTheDocument();
    expect(screen.getByText('This connection is not available for your school yet.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Connect Google Classroom' })).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.getByRole('button', { name: 'Connect Zoom' })).toBeInTheDocument();
  });

  it('connect follows only the backend-issued redirect and reads nothing from the URL', async () => {
    api.get.mockResolvedValue({ data: [zoomSandbox] });
    api.post.mockResolvedValue({ data: { redirect_url: 'https://provider.example/authorize?x=1', expires_at: 'z' } });
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Connect Zoom' }));
    await userEvent.type(screen.getByLabelText('Provider account'), 'admin@school.example');
    await userEvent.click(screen.getByRole('button', { name: 'Continue to provider' }));
    await waitFor(() => expect(nav.assign).toHaveBeenCalledWith('https://provider.example/authorize?x=1'));
    expect(api.post).toHaveBeenCalledWith('/integrations/oauth/zoom/start', { account_ref: 'admin@school.example' });
    expect(screen.queryByText(/leak/)).toBeNull();
  });

  it('a refused start shows an identity-opaque error and does not navigate', async () => {
    api.get.mockResolvedValue({ data: [zoomSandbox] });
    api.post.mockRejectedValue(httpError(403, 'PROVIDER.OPERATION.NOT_ADMITTED'));
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: 'Connect Zoom' }));
    await userEvent.type(screen.getByLabelText('Provider account'), 'a');
    await userEvent.click(screen.getByRole('button', { name: 'Continue to provider' }));
    expect(await screen.findByText(/This connection is not available right now/)).toBeInTheDocument();
    expect(nav.assign).not.toHaveBeenCalled();
  });

  it('disconnect confirms naming the effect, sends an idempotency key and returns focus', async () => {
    api.get.mockResolvedValue({ data: [teamsLive] });
    api.post.mockResolvedValue({ data: { disconnected: true, decisions_invalidated: 1 } });
    renderPage();
    const trigger = await screen.findByRole('button', { name: 'Disconnect Microsoft Teams' });
    await userEvent.click(trigger);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/deletes the stored connection/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Disconnect' }));
    await waitFor(() => expect(api.post).toHaveBeenCalled());
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe('/integrations/oauth/microsoft_teams/disconnect');
    expect(body).toEqual({});
    expect(config.headers['Idempotency-Key']).toMatch(/.+/);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it('cancelling a dialog returns focus to the triggering control', async () => {
    api.get.mockResolvedValue({ data: [zoomSandbox] });
    renderPage();
    const trigger = await screen.findByRole('button', { name: 'Connect Zoom' });
    await userEvent.click(trigger);
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });

  it('offline shows a banner and disables every control', async () => {
    net.online = false;
    api.get.mockResolvedValue({ data: [zoomSandbox, teamsLive] });
    renderPage();
    expect(await screen.findByText(/You are offline/)).toBeInTheDocument();
    // The banner renders before the list query settles, so wait for the rows
    // themselves before asserting each control is disabled.
    const connect = await screen.findByRole('button', { name: 'Connect Zoom' });
    const disconnect = screen.getByRole('button', { name: 'Disconnect Microsoft Teams' });
    expect(connect).toBeDisabled();
    expect(disconnect).toBeDisabled();
  });
});
