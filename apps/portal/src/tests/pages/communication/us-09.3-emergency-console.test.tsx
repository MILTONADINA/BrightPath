/**
 * US-09.3 emergency console (features/feature-09 FR-003). Written per the
 * owner order of 2026-11-10; not run until the whole platform is coded.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { allowedEmergencyActions } from '@/lib/api/comm-emergency';
import { ORG_ID, UUID_RE, apiError, getStub, renderWithProviders, setOnline } from './comm-test-utils';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));
// The named school grants come from GET /me/capabilities (FR-024.a), answered by
// getStub with the list each case hands it. The stand-in below is for the ids
// that are not named grants, which nothing publishes.
vi.mock('@/lib/backend-api', async () => ({
  backendApi: (await import('@/lib/api/backendApi')).backendApi,
}));
vi.mock('@/lib/api/comm-safety', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/comm-safety')>()),
  fetchCommCapabilities: async () => {
    const { backendApi } = await import('@/lib/api/backendApi');
    const { data } = await backendApi.get<{ capabilities: string[] }>('/communication/capabilities');
    return new Set(data.capabilities);
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1' }, getCurrentOrganizationId: () => ORG_ID }),
}));

vi.mock('@/hooks/useConversations', () => ({
  useConversationMessages: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }),
  useSendMessage: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
  useMarkMessagesRead: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
}));

import { backendApi } from '@/lib/api/backendApi';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import EmergencyConsolePage from '@/pages/communication/emergency/EmergencyConsolePage';
import { MessageThread } from '@/pages/messaging/MessageThread';

const INCIDENT = '55555555-5555-4555-8555-555555555555';
const R1 = '66666666-6666-4666-8666-666666666666';

const incident = (state: string) => ({
  id: INCIDENT,
  organization_id: ORG_ID,
  state,
  purpose_code: 'lockdown',
  template_key: null,
  confirmations: 0,
  exception_reason: null,
  after_action_ref: null,
  created_at: '2026-11-12T08:00:00Z',
  updated_at: '2026-11-12T08:00:00Z',
});

const step = (kind: string, state: string) => ({
  id: crypto.randomUUID(),
  incident_id: INCIDENT,
  seq: 2,
  kind,
  state,
  created_at: '2026-11-12T08:01:00Z',
});

describe('US-09.3 emergency console', () => {
  beforeEach(() => {
    __resetProjectionStoreForTests();
    vi.mocked(backendApi.get).mockReset();
    vi.mocked(backendApi.post).mockReset();
    setOnline(true);
  });

  it('mirrors the backend state machine (acknowledge is not a console action)', () => {
    expect([...allowedEmergencyActions('initiated')].sort()).toEqual(['cancel', 'confirm', 'exception']);
    expect(allowedEmergencyActions('escalated').has('close')).toBe(false);
    expect(allowedEmergencyActions('acknowledged').has('close')).toBe(true);
    expect(allowedEmergencyActions('closed').size).toBe(0);
  });

  it('is denied without any emergency authority', async () => {
    vi.mocked(backendApi.get).mockImplementation(getStub([]) as never);
    renderWithProviders(<EmergencyConsolePage />);
    expect(await screen.findByText('You are not a named emergency authority for this school.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start alert' })).not.toBeInTheDocument();
  });

  it('has a distinct identity heading', async () => {
    vi.mocked(backendApi.get).mockImplementation(getStub(['communication.emergency.initiate']) as never);
    renderWithProviders(<EmergencyConsolePage />);
    expect(await screen.findByRole('heading', { name: 'Emergency console' })).toBeInTheDocument();
  });

  it('initiates with intent_id, Idempotency-Key and the school, then offers only permitted next steps', async () => {
    vi.mocked(backendApi.get).mockImplementation(
      getStub(['communication.emergency.initiate', 'communication.emergency.cancel']) as never,
    );
    vi.mocked(backendApi.post).mockResolvedValueOnce({ data: incident('initiated') } as never);
    renderWithProviders(<EmergencyConsolePage />);
    await userEvent.type(await screen.findByLabelText(/Emergency authority/), 'head-teacher');
    await userEvent.type(screen.getByLabelText(/Purpose code/), 'lockdown');
    await userEvent.click(screen.getByRole('button', { name: 'Start alert' }));
    const [path, body, config] = vi.mocked(backendApi.post).mock.calls[0];
    expect(path).toBe('/emergency/incidents');
    expect(body).toMatchObject({ organization_id: ORG_ID, authority_ref: 'head-teacher', purpose_code: 'lockdown' });
    expect((body as { intent_id: string }).intent_id).toMatch(UUID_RE);
    expect(config).toEqual({ headers: { 'Idempotency-Key': (body as { intent_id: string }).intent_id } });
    expect(await screen.findByRole('button', { name: 'Cancel alert' })).toBeInTheDocument();
    // No confirm capability: the confirm step is absent, not disabled.
    expect(screen.queryByRole('button', { name: 'Confirm alert' })).not.toBeInTheDocument();
  });

  it('requires a 10-character reason for a confirmation exception', async () => {
    vi.mocked(backendApi.get).mockImplementation(getStub(['communication.emergency.exception']) as never);
    renderWithProviders(<EmergencyConsolePage />);
    await userEvent.type(await screen.findByLabelText(/Incident reference/), INCIDENT);
    await userEvent.click(screen.getByRole('button', { name: 'Open incident' }));
    await userEvent.type(screen.getByLabelText(/Why no second person could confirm/), 'short');
    await userEvent.click(screen.getByRole('button', { name: 'Record exception' }));
    expect(screen.getByText('Please write at least 10 characters.')).toBeInTheDocument();
    expect(backendApi.post).not.toHaveBeenCalled();
  });

  it('escalates with named recipients and a manual fallback, then shows the fallback list', async () => {
    vi.mocked(backendApi.get).mockImplementation(getStub(['communication.emergency.escalate']) as never);
    vi.mocked(backendApi.post).mockResolvedValueOnce({ data: step('ESCALATE', 'escalated') } as never);
    renderWithProviders(<EmergencyConsolePage />);
    await userEvent.type(await screen.findByLabelText(/Incident reference/), INCIDENT);
    await userEvent.click(screen.getByRole('button', { name: 'Open incident' }));
    await userEvent.type(screen.getByLabelText(/^Recipients/), R1);
    await userEvent.type(screen.getByLabelText(/^Manual fallback/), 'phone-tree-A');
    await userEvent.click(screen.getByRole('button', { name: 'Send alert' }));
    const [path, body] = vi.mocked(backendApi.post).mock.calls[0];
    expect(path).toBe(`/emergency/incidents/${INCIDENT}/escalate`);
    expect(body).toMatchObject({ recipient_ids: [R1], manual_fallback_ref: 'phone-tree-A' });
    expect(await screen.findByText('Manual fallback list')).toBeInTheDocument();
  });

  it('shows the cancel copy after a cancel and a plain error on a refused step', async () => {
    vi.mocked(backendApi.get).mockImplementation(getStub(['communication.emergency.cancel']) as never);
    vi.mocked(backendApi.post)
      .mockRejectedValueOnce(apiError('EMERGENCY_STEP_NOT_ALLOWED', 409))
      .mockResolvedValueOnce({ data: step('CANCEL', 'cancelled') } as never);
    renderWithProviders(<EmergencyConsolePage />);
    await userEvent.type(await screen.findByLabelText(/Incident reference/), INCIDENT);
    await userEvent.click(screen.getByRole('button', { name: 'Open incident' }));
    await userEvent.type(screen.getByLabelText(/Reason for cancelling/), 'False alarm');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel alert' }));
    expect(await screen.findByText('This step is not allowed at the incident’s current stage.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel alert' }));
    expect(await screen.findByText(/This alert was cancelled by an authorized person/)).toBeInTheDocument();
  });

  it('is not linked from the ordinary compose thread', () => {
    const thread = readFileSync(resolve(__dirname, '../../../pages/messaging/MessageThread.tsx'), 'utf8');
    expect(thread).not.toMatch(/communication\/emergency|EmergencyConsole/);
  });

  it('behaviour: the rendered compose thread offers no link, button or text into the emergency console', () => {
    setOnline(true);
    const { container } = renderWithProviders(<MessageThread conversationId="conversation-1" />);
    expect(screen.getAllByRole('button').length).toBeGreaterThan(0);
    const hrefs = [...container.querySelectorAll('a[href]')].map((a) => a.getAttribute('href') ?? '');
    expect(hrefs.filter((href) => /communication\/emergency/.test(href))).toEqual([]);
    expect(screen.queryByText(/emergency/i)).toBeNull();
  });
});
