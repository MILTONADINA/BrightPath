/**
 * FR-012 (BP-COMMS-PREFERENCE-001) channel and purpose preferences screen,
 * features/feature-09 Screen Requirements "Preferences". Written per the owner
 * order of 2026-11-10; not run until the whole platform is coded.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { ORG_ID, UUID_RE, apiError, renderWithProviders, setOnline } from './comm-test-utils';

vi.mock('@/lib/api/comm-preferences', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/comm-preferences')>();
  return { ...actual, fetchPreferences: vi.fn(), setPreference: vi.fn() };
});
vi.mock('@/lib/api/comm-safety', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/comm-safety')>();
  return { ...actual, fetchCommCapabilities: vi.fn() };
});
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1' }, getCurrentOrganizationId: () => ORG_ID }),
}));

import { fetchPreferences, setPreference, type CommPreference } from '@/lib/api/comm-preferences';
import { fetchCommCapabilities } from '@/lib/api/comm-safety';
import CommunicationPreferencesPage from '@/pages/communication/preferences/CommunicationPreferencesPage';

const PERSON = '33333333-3333-4333-8333-333333333333';
const EFFECTIVE = '2026-11-12T09:30:00.000Z';

function pref(over: Partial<CommPreference>): CommPreference {
  return {
    id: crypto.randomUUID(),
    person_ref: PERSON,
    purpose: 'guardian_messaging',
    channel: 'sms',
    state: 'opted_in',
    effective_at: EFFECTIVE,
    version: 1,
    ...over,
  };
}

const renderPage = (person: string | null = PERSON) =>
  renderWithProviders(<CommunicationPreferencesPage />, {
    path: '/communication/preferences',
    route: person ? `/communication/preferences?person=${person}` : '/communication/preferences',
  });

describe('FR-012 CommunicationPreferencesPage', () => {
  beforeEach(() => {
    vi.mocked(fetchPreferences).mockReset();
    vi.mocked(setPreference).mockReset();
    vi.mocked(fetchCommCapabilities).mockResolvedValue({ capabilities: new Set(['communication.preference.set']), undetermined: new Set() });
    setOnline(true);
  });

  it('renders nothing actionable and never reads preferences without the capability', async () => {
    vi.mocked(fetchCommCapabilities).mockResolvedValue({ capabilities: new Set(), undetermined: new Set() });
    renderPage();
    expect(await screen.findByText('You do not have access to this area.')).toBeInTheDocument();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(fetchPreferences).not.toHaveBeenCalled();
  });

  it('shows the denied state when the backend says the person is not the caller', async () => {
    vi.mocked(fetchPreferences).mockRejectedValue(apiError('COMM_PREFERENCE_NOT_OWN'));
    renderPage();
    expect(
      await screen.findByText('You can only view or change your own contact preferences.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('shows the offline state, saves nothing and offers no switch', async () => {
    setOnline(false);
    renderPage();
    expect(await screen.findByText('Online required; nothing is saved here')).toBeInTheDocument();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(fetchPreferences).not.toHaveBeenCalled();
    expect(setPreference).not.toHaveBeenCalled();
  });

  it('renders mandatory notices read-only, never as a toggle, with a plain explanation', async () => {
    vi.mocked(fetchPreferences).mockResolvedValue({ items: [] });
    renderPage();
    expect(await screen.findByText('Emergency alerts')).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: /Emergency alerts/ })).toBeNull();
    expect(screen.queryByRole('switch', { name: /Fee and payment notices/ })).toBeNull();
    expect(screen.getAllByText('Required notice. It cannot be switched off here.')).toHaveLength(2);
    expect(screen.getByText(/Some notices are required/)).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: /Messages from the school/ })).toBeInTheDocument();
  });

  it('shows the empty state when no choice was made yet', async () => {
    vi.mocked(fetchPreferences).mockResolvedValue({ items: [] });
    renderPage();
    expect(await screen.findByText(/No choices made yet/)).toBeInTheDocument();
  });

  it('withdraws through the backend with an intent id and shows effective time and suppression', async () => {
    vi.mocked(fetchPreferences).mockResolvedValue({ items: [pref({})] });
    vi.mocked(setPreference).mockResolvedValue(pref({ state: 'opted_out', version: 2 }));
    renderPage();
    const toggle = await screen.findByRole('switch', { name: /Messages from the school/ });
    fireEvent.click(toggle);
    await waitFor(() => expect(setPreference).toHaveBeenCalledTimes(1));
    const input = vi.mocked(setPreference).mock.calls[0][0];
    expect(input).toMatchObject({
      person_ref: PERSON,
      purpose: 'guardian_messaging',
      channel: 'sms',
      state: 'opted_out',
    });
    expect(input.intent_id).toMatch(UUID_RE);
    const when = new Date(EFFECTIVE).toLocaleString();
    expect(await screen.findByText(`Change saved. In effect from ${when}.`)).toBeInTheDocument();
    expect(screen.getByText(/including messages already queued/)).toBeInTheDocument();
    expect(screen.getByText(/earlier choices are kept as a record/)).toBeInTheDocument();
  });

  it('reuses the intent id when the same failed choice is retried', async () => {
    vi.mocked(fetchPreferences).mockResolvedValue({ items: [pref({})] });
    vi.mocked(setPreference).mockRejectedValueOnce(new Error('net'));
    renderPage();
    const toggle = await screen.findByRole('switch', { name: /Messages from the school/ });
    fireEvent.click(toggle);
    // INV-VERIFY-191: a lost answer is an unconfirmed save, never "Nothing was saved".
    expect(await screen.findByText(/We could not confirm whether this was saved/)).toBeInTheDocument();
    expect(screen.queryByText('You are offline. Nothing was saved.')).not.toBeInTheDocument();
    vi.mocked(setPreference).mockResolvedValueOnce(pref({ state: 'opted_out', version: 2 }));
    fireEvent.click(await screen.findByRole('switch', { name: /Messages from the school/ }));
    await waitFor(() => expect(setPreference).toHaveBeenCalledTimes(2));
    const [first, second] = vi.mocked(setPreference).mock.calls.map((c) => c[0].intent_id);
    expect(second).toBe(first);
  });

  it('shows the effective time of an existing choice and a plain error on a version conflict', async () => {
    vi.mocked(fetchPreferences).mockResolvedValue({
      items: [pref({ purpose: 'pickup_coordination', state: 'opted_out' })],
    });
    vi.mocked(setPreference).mockRejectedValue(apiError('COMM_PREFERENCE_VERSION_CONFLICT', 409));
    renderPage();
    const when = new Date(EFFECTIVE).toLocaleString();
    expect(await screen.findByText(`In effect from ${when}`)).toBeInTheDocument();
    expect(screen.getByText('Switched off')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: /Pickup arrangements/ }));
    expect(
      await screen.findByText('Someone changed this preference at the same time. Refresh and try again.'),
    ).toBeInTheDocument();
  });

  it('asks for a person record when no person is given', async () => {
    renderPage(null);
    expect(await screen.findByText(/Open this page from a person’s record/)).toBeInTheDocument();
    expect(fetchPreferences).not.toHaveBeenCalled();
  });
});
