// US-46.2: the audience is derived on the server and provider sessions are
// separate (AC BP-BLUEPRINT-0701-AC-001). Written for the integrator; not run here.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { AlumniEventEditor } from '../AlumniEventEditor';
import {
  EVENT_ID,
  FORBIDDEN_EVENT_KEYS,
  apiError,
  callOf,
  clickButton,
  eventView,
  fillBasics,
  fillInterval,
  renderWithClient,
  typeInto,
  versionRow,
} from './alumniEventEditorTestKit';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', organization_id: '11111111-1111-4111-8111-111111111111' } }),
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));

let server = eventView(versionRow({ timezone: 'Africa/Nairobi' }));

beforeEach(() => {
  server = eventView(versionRow({ timezone: 'Africa/Nairobi' }));
  api.get.mockImplementation(async () => ({ data: server }));
});
afterEach(() => vi.clearAllMocks());

describe('US-46.2 server-derived audience and separate provider sessions', () => {
  it('US-46.2 offers no audience, year, programme or "all alumni" control', () => {
    renderWithClient(<AlumniEventEditor />);
    expect(screen.getByTestId('audience-preview')).toHaveTextContent('The server works out who can see this event');
    expect(screen.getByTestId('audience-preview')).toHaveTextContent('never chosen here');
    expect(screen.queryByLabelText(/audience/i)).toBeNull();
    expect(screen.queryByLabelText(/graduation year/i)).toBeNull();
    expect(screen.queryByLabelText(/programme/i)).toBeNull();
    expect(screen.queryByRole('checkbox', { name: /all alumni/i })).toBeNull();
    expect(screen.queryByRole('option', { name: /all alumni/i })).toBeNull();
  });

  it('US-46.2 has no meeting URL or password field and the provider-session selector is disabled', () => {
    renderWithClient(<AlumniEventEditor />);
    expect(screen.queryByLabelText(/meeting (url|link)/i)).toBeNull();
    expect(screen.queryByLabelText(/password/i)).toBeNull();
    const session = screen.getByRole('combobox', { name: /Virtual session/ });
    expect(session).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText(/There is no meeting link or password field/)).toBeInTheDocument();
  });

  it('US-46.2 sends no audience, URL, password or provider reference on create, version or publish', async () => {
    api.post.mockImplementation(async (url: string, body: Record<string, unknown>) => {
      if (url === '/alumni/events') {
        server = eventView(versionRow({ timezone: 'Africa/Nairobi', local_start: String(body.local_start), local_end: String(body.local_end) }));
        return { data: server };
      }
      server = { ...server, state: 'PUBLISHED', published_version: server.current_version };
      return { data: server };
    });
    api.patch.mockImplementation(async (_url: string, body: Record<string, unknown>) => {
      server = eventView(versionRow({ version: 2, timezone: 'Africa/Nairobi', description: String(body.description), local_start: '2026-12-12T18:00', local_end: '2026-12-12T21:00' }));
      return { data: server };
    });
    renderWithClient(<AlumniEventEditor />);
    fillBasics();
    fillInterval(['2026-12-12', '18:00'], ['2026-12-12', '21:00']);
    clickButton('Save draft');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save as new version' })).toBeInTheDocument());
    typeInto(/^Description/, 'Dinner in the main hall');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save as new version' })).toBeEnabled());
    clickButton('Save as new version');
    await waitFor(() => expect(api.patch).toHaveBeenCalledTimes(1));
    expect(callOf(api.patch).url).toBe(`/alumni/events/${EVENT_ID}`);
    expect(callOf(api.patch).body).toMatchObject({ expected_version: 1, description: 'Dinner in the main hall' });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Publish version 2' })).toBeEnabled());
    clickButton('Publish version 2');
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(callOf(api.post, 1).body).toEqual({ intent_id: callOf(api.post, 1).key });
    for (const body of [callOf(api.post, 0).body, callOf(api.patch).body]) {
      for (const forbidden of FORBIDDEN_EVENT_KEYS) expect(body).not.toHaveProperty(forbidden);
    }
  });

  it('US-46.2 explains a refused provider session instead of retrying it', async () => {
    api.post.mockRejectedValue(apiError(422, 'ALUMNI.EVENT.PROVIDER_SESSION_DISABLED'));
    renderWithClient(<AlumniEventEditor />);
    fillBasics();
    fillInterval(['2026-12-12', '18:00'], ['2026-12-12', '21:00']);
    clickButton('Save draft');
    expect(await screen.findByTestId('editor-refused')).toHaveTextContent('Virtual sessions are not enabled for your school.');
    expect(screen.queryByRole('button', { name: 'Check status' })).toBeNull();
    expect(api.post).toHaveBeenCalledTimes(1);
  });
});
