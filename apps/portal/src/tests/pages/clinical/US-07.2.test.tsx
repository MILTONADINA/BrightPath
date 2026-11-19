/**
 * US-07.2 Record or correct a clinical encounter (BP-HEALTH-ENCOUNTER-AC-001).
 * Encounter list/detail states: loading, empty, error with retry, denied,
 * release-disabled, version-conflict dialog; one intent per visit.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactElement } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const net = vi.hoisted(() => ({ online: true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => net.online }));
vi.mock('@/lib/clinical/clinical-release-gate', () => ({
  isClinicalOperationAdmitted: () => true,
  isClinicalSurfaceAdmitted: () => true,
  CLINICAL_RELEASE_OPERATIONS: [],
}));

import ClinicalEncounterList, {
  NO_VISITS_COPY,
} from '@/pages/clinical/encounters/ClinicalEncounterList';
import ClinicalEncounterDetail from '@/pages/clinical/encounters/ClinicalEncounterDetail';

const ENCOUNTER_ID = '11111111-1111-4111-8111-111111111111';
const LEARNER_ID = '22222222-2222-4222-8222-222222222222';

const apiError = (status: number, code: string) => ({
  response: { status, data: { success: false, data: null, error: { code, message: 'x' } } },
});
const networkError = () => ({ request: {}, message: 'Network Error' });

function renderAt(path: string, ui: ReactElement, pattern: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path={pattern} element={ui} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const renderList = () =>
  renderAt('/nurse/clinical/encounters', <ClinicalEncounterList />, '/nurse/clinical/encounters');
const renderDetail = () =>
  renderAt(
    `/nurse/clinical/encounters/${ENCOUNTER_ID}`,
    <ClinicalEncounterDetail />,
    '/nurse/clinical/encounters/:encounterId',
  );

const encounter = (version: number, overrides: Record<string, unknown> = {}) => ({
  id: ENCOUNTER_ID,
  student_id: LEARNER_ID,
  learner_name: 'Amara Okafor-Mensah',
  version_no: version,
  status: 'observation',
  visit_date: '2026-11-10',
  complaint: 'Headache',
  diagnosis: null,
  treatment: null,
  ...overrides,
});

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
  net.online = true;
});

describe('US-07.2 encounter list', () => {
  it('shows loading, then the empty state "No visits recorded"', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    api.get.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    renderList();
    expect(screen.getByRole('status')).toHaveTextContent(/loading visits/i);
    resolve({ data: { items: [], next_cursor: null } });
    expect(await screen.findByText(NO_VISITS_COPY)).toBeInTheDocument();
  });

  it('requests a bounded cursor page (limit <= 100)', async () => {
    api.get.mockResolvedValueOnce({ data: { items: [], next_cursor: null } });
    renderList();
    await screen.findByText(NO_VISITS_COPY);
    const [path, options] = api.get.mock.calls[0];
    expect(path).toBe('/clinical/encounters');
    expect(options.params.limit).toBeLessThanOrEqual(100);
  });

  it('shows an error with retry that re-reads the list', async () => {
    api.get.mockRejectedValueOnce(apiError(500, 'INTERNAL_SERVER_ERROR'));
    api.get.mockResolvedValueOnce({ data: { items: [encounter(1)], next_cursor: null } });
    renderList();
    await userEvent.click(await screen.findByRole('button', { name: /retry/i }));
    expect(await screen.findByText('Headache')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('shows denied when the actor has no clinical capability (by code, not status)', async () => {
    api.get.mockRejectedValueOnce(apiError(403, 'FORBIDDEN'));
    renderList();
    expect(await screen.findByText(/no clinical access/i)).toBeInTheDocument();
  });

  it('shows "not available in this release" for the release-disabled response', async () => {
    api.get.mockRejectedValueOnce(apiError(503, 'RELEASE_AUTHORITY_UNAVAILABLE'));
    renderList();
    expect(await screen.findByText(/not available in this release/i)).toBeInTheDocument();
  });

  it('shows unrecorded clinical values as Not recorded / Unknown, never as none', async () => {
    api.get.mockResolvedValueOnce({
      data: { items: [encounter(2, { complaint: null, status: null, learner_name: null })], next_cursor: null },
    });
    renderList();
    expect(await screen.findByText('Not recorded')).toBeInTheDocument();
    expect(screen.getAllByText('Unknown').length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/^none$/i)).toBeNull();
  });
});

describe('US-07.2 encounter correction', () => {
  it('opens the version-conflict dialog on a stale base and keeps the change unsaved', async () => {
    api.get.mockResolvedValueOnce({ data: encounter(1) });
    api.get.mockResolvedValue({ data: encounter(2, { complaint: 'Fever' }) });
    api.post.mockRejectedValueOnce(apiError(409, 'CONFLICT'));
    renderDetail();
    await userEvent.click(await screen.findByRole('button', { name: /correct this visit/i }));
    const reason = screen.getByLabelText(/reason for correction/i);
    await userEvent.type(reason, 'Recorded on wrong visit');
    const complaint = screen.getByLabelText(/reason for visit/i);
    await userEvent.clear(complaint);
    await userEvent.type(complaint, 'Migraine');
    await userEvent.click(screen.getByRole('button', { name: /save correction/i }));

    expect(await screen.findByRole('heading', { name: /this visit changed/i })).toBeInTheDocument();
    expect(screen.getByText(/your change was not saved/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/your unsaved change/i)).toHaveTextContent('Migraine');
    await waitFor(() =>
      expect(screen.getByLabelText(/current version/i)).toHaveTextContent('Fever'),
    );
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe(`/clinical/encounters/${ENCOUNTER_ID}/corrections`);
    expect(body.base_version).toBe(1);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('replays the same intent when a correction response is lost (one encounter identity)', async () => {
    api.get.mockResolvedValue({ data: encounter(1) });
    api.post.mockRejectedValueOnce(networkError());
    api.post.mockResolvedValueOnce({ data: encounter(2) });
    renderDetail();
    await userEvent.click(await screen.findByRole('button', { name: /correct this visit/i }));
    await userEvent.type(screen.getByLabelText(/reason for correction/i), 'Typo');
    await userEvent.type(screen.getByLabelText(/^notes$/i), 'Rested 20 minutes');
    await userEvent.click(screen.getByRole('button', { name: /save correction/i }));
    expect(await screen.findByText(/not confirmed/i, { selector: '.MuiAlertTitle-root' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /retry/i }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const first = api.post.mock.calls[0][1];
    const second = api.post.mock.calls[1][1];
    expect(second.intent_id).toBe(first.intent_id);
    expect(api.post.mock.calls[1][2].headers['Idempotency-Key']).toBe(first.intent_id);
  });

  it('is online only: offline disables correction and sends nothing', async () => {
    net.online = false;
    api.get.mockResolvedValue({ data: encounter(1) });
    renderDetail();
    expect(await screen.findByText(/nothing was saved/i)).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /correct this visit/i })).toBeDisabled();
    expect(api.post).not.toHaveBeenCalled();
  });
});
