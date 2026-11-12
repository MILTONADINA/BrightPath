/**
 * US-33.3 (BP-SECURITY-INCIDENT-AC-001): restricted incident evidence.
 * Evidence comes only from the per-incident read; a former actor sees the
 * access-ended state and no evidence; a non-actor sees a neutral denial; no
 * danger, risk or person label is shown or sent; writes are replay-safe.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { UUID_RE, apiError, ok, renderSecurityOps } from './security-ops-test-utils';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
const online = vi.hoisted(() => ({ value: true }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

import SecurityIncidentReview from './SecurityIncidentReview';

const INCIDENT_ID = '66666666-6666-4666-8666-666666666666';
const SUMMARY = {
  id: INCIDENT_ID,
  incident_type: 'weapon',
  severity: 'high',
  title: 'Item reported at gate',
  location: 'Gate A',
  occurred_at: '2026-11-12T07:30:00.000Z',
  status: 'open',
};
const READ = {
  incident: { ...SUMMARY, retention_class: 'incident_matrix_a', legal_hold: false, external_reports: [] },
  reader_role: 'handler',
  current: null,
  versions: [
    {
      version: 1,
      description: 'Reported by the gate officer.',
      persons_involved: ['Learner A'],
      witnesses: ['Officer B'],
      typed_references: null,
      reason: 'Initial report',
      created_at: '2026-11-12T07:35:00.000Z',
    },
  ],
};

function routeGet(evidence: () => Promise<unknown>) {
  mockGet.mockImplementation((path: string) => {
    if (path === '/security-ops/incidents') return Promise.resolve({ data: { success: true, data: [SUMMARY], meta: {} } });
    if (path === `/security-ops/incidents/${INCIDENT_ID}`) return evidence();
    return Promise.reject(apiError(404, 'SECURITY.RECORD.NOT_FOUND'));
  });
}

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  online.value = true;
  routeGet(() => Promise.resolve(ok(READ)));
});

async function openRecord() {
  renderSecurityOps(<SecurityIncidentReview />);
  fireEvent.click(await screen.findByRole('button', { name: 'Open record' }));
}

describe('US-33.3 incident review', () => {
  it('lists the allegation summary without evidence and reads evidence per incident', async () => {
    renderSecurityOps(<SecurityIncidentReview />);
    expect(await screen.findByText('Item reported at gate')).toBeInTheDocument();
    expect(screen.queryByText('Reported by the gate officer.')).toBeNull();
    expect(mockGet).not.toHaveBeenCalledWith(`/security-ops/incidents/${INCIDENT_ID}`, undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Open record' }));
    expect(await screen.findByText('Reported by the gate officer.')).toBeInTheDocument();
    expect(mockGet).toHaveBeenCalledWith(`/security-ops/incidents/${INCIDENT_ID}`, undefined);
  });

  it('shows severity as the reported value with no danger label, score or external report', async () => {
    await openRecord();
    await screen.findByTestId('incident-evidence');
    expect(screen.getByText(/Reported severity: high/)).toBeInTheDocument();
    const text = document.body.textContent ?? '';
    expect(text).not.toMatch(/risk score|dangerous|threat level|watchlist|police notified/i);
    expect(text).toMatch(/sends no\s+external report/);
  });

  it('shows the access-ended state and no evidence for a former actor', async () => {
    routeGet(() => Promise.reject(apiError(404, 'SECURITY.INCIDENT.ACCESS_ENDED')));
    await openRecord();
    expect(await screen.findByTestId('incident-access-ended')).toBeInTheDocument();
    expect(screen.queryByText('Reported by the gate officer.')).toBeNull();
    expect(screen.queryByText('Learner A', { exact: false })).toBeNull();
  });

  it('shows a neutral denial for a principal who is not an actor', async () => {
    routeGet(() => Promise.reject(apiError(404, 'SECURITY.RECORD.NOT_FOUND')));
    await openRecord();
    expect(await screen.findByTestId('security-ops-denied')).toHaveTextContent('You do not have access');
  });

  it('appends an evidence version with intent_id and Idempotency-Key and no inference field', async () => {
    mockPost.mockResolvedValue(ok({ incident_id: INCIDENT_ID, version: 2 }));
    await openRecord();
    await screen.findByTestId('incident-evidence');
    fireEvent.change(screen.getByLabelText(/Description/), { target: { value: 'Item handed to the office.' } });
    fireEvent.change(screen.getByLabelText(/Reason for this version/), { target: { value: 'Follow-up' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add version' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/security-ops/incidents/${INCIDENT_ID}/evidence-versions`);
    expect(body.intent_id).toMatch(UUID_RE);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    for (const k of ['dangerousness', 'risk_score', 'person_label', 'external_report', 'police_notified']) {
      expect(body).not.toHaveProperty(k);
    }
  });

  it('hides the evidence when a write answers that access has ended', async () => {
    mockPost.mockRejectedValue(apiError(404, 'SECURITY.INCIDENT.ACCESS_ENDED'));
    await openRecord();
    await screen.findByTestId('incident-evidence');
    fireEvent.change(screen.getByLabelText(/Description/), { target: { value: 'More detail' } });
    fireEvent.change(screen.getByLabelText(/Reason for this version/), { target: { value: 'Update' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add version' }));
    expect(await screen.findByTestId('incident-access-ended')).toBeInTheDocument();
    expect(screen.queryByText('Reported by the gate officer.')).toBeNull();
  });

  it('changes an actor with intent_id and Idempotency-Key', async () => {
    mockPost.mockResolvedValue(ok({}));
    await openRecord();
    await screen.findByTestId('incident-evidence');
    fireEvent.change(screen.getByLabelText(/Staff member ID/), {
      target: { value: '77777777-7777-4777-8777-777777777777' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save actor change' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/security-ops/incidents/${INCIDENT_ID}/actors`);
    expect(body).toMatchObject({ role: 'handler', action: 'add' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });
});
