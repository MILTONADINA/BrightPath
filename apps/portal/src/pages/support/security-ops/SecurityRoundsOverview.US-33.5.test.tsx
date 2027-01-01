/**
 * US-33.5 (BP-SECURITY-OPERATION-PRIVACY-AC-001): records stay distinct and
 * the portal is manual-first. A round shows only the server's "N of M
 * checkpoints observed" and verdict; a round-only principal is denied the
 * visitor and incident screens neutrally; an outage shows the manual
 * procedure and no completion claim.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import {
  COMPLETION_LANGUAGE,
  apiError,
  keyset,
  ok,
  renderSecurityOps,
} from './security-ops-test-utils';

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

import SecurityRoundsOverview from './SecurityRoundsOverview';
import SecurityVisitorRegister from './SecurityVisitorRegister';
import SecurityIncidentReview from './SecurityIncidentReview';

const ROUND_ID = '33333333-3333-4333-8333-333333333333';
const ASSIGNMENT = {
  id: '44444444-4444-4444-8444-444444444444',
  round_id: ROUND_ID,
  window_start: '2026-11-12T18:00:00.000Z',
  window_end: '2026-11-12T19:00:00.000Z',
  required_checkpoints: ['Gate A', 'Library', 'Dormitory block'],
  created_at: '2026-11-12T08:00:00.000Z',
};
const VIEW = {
  round_id: ROUND_ID,
  window_start: ASSIGNMENT.window_start,
  window_end: ASSIGNMENT.window_end,
  required_checkpoints: ASSIGNMENT.required_checkpoints,
  state: 'incomplete',
  progress: '1 of 3 checkpoints observed',
  observed: 1,
  required: 3,
  missing: ['Library', 'Dormitory block'],
  non_qualifying: [],
  observations: [
    {
      id: '55555555-5555-4555-8555-555555555555',
      round_id: ROUND_ID,
      checkpoint: 'Gate A',
      captured_at: '2026-11-12T18:05:00.000Z',
      synced_at: '2026-11-13T07:00:00.000Z',
      location_present: false,
      late: true,
      status: 'clear',
    },
  ],
};

function routeGet(view: unknown) {
  mockGet.mockImplementation((path: string) => {
    if (path === '/security-ops/round-assignments') return Promise.resolve(keyset([ASSIGNMENT]));
    if (path === `/security-ops/rounds/${ROUND_ID}`) return Promise.resolve(ok(view));
    return Promise.reject(apiError(404, 'SECURITY.RECORD.NOT_FOUND'));
  });
}

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  online.value = true;
  routeGet(VIEW);
});

describe('US-33.5 rounds overview and record separation', () => {
  it('shows only the server count and an incomplete verdict, with provenance chips', async () => {
    renderSecurityOps(<SecurityRoundsOverview />);
    fireEvent.click(await screen.findByRole('button', { name: 'Show observations' }));
    expect(await screen.findByTestId('round-progress')).toHaveTextContent(
      '1 of 3 checkpoints observed'
    );
    expect(screen.getByTestId('round-state')).toHaveTextContent('Incomplete');
    expect(screen.getByText('No location')).toBeInTheDocument();
    expect(screen.getByText('Late')).toBeInTheDocument();
    expect(screen.getByText(/Not yet observed: Library, Dormitory block/)).toBeInTheDocument();
    expect(document.body.textContent ?? '').not.toMatch(COMPLETION_LANGUAGE);
  });

  it('describes a server-computed completed round without "round complete" wording', async () => {
    routeGet({
      ...VIEW,
      state: 'completed',
      progress: '3 of 3 checkpoints observed',
      observed: 3,
      missing: [],
    });
    renderSecurityOps(<SecurityRoundsOverview />);
    fireEvent.click(await screen.findByRole('button', { name: 'Show observations' }));
    expect(await screen.findByTestId('round-state')).toHaveTextContent('server-computed');
    expect(document.body.textContent ?? '').not.toMatch(COMPLETION_LANGUAGE);
  });

  it('falls back to the count when server progress text would claim completion', async () => {
    routeGet({ ...VIEW, progress: 'Round complete' });
    renderSecurityOps(<SecurityRoundsOverview />);
    fireEvent.click(await screen.findByRole('button', { name: 'Show observations' }));
    expect(await screen.findByTestId('round-progress')).toHaveTextContent(
      '1 of 3 checkpoints observed'
    );
  });

  it('shows the manual patrol empty state when no rounds are assigned', async () => {
    mockGet.mockResolvedValue(keyset([]));
    renderSecurityOps(<SecurityRoundsOverview />);
    expect(await screen.findByTestId('security-ops-empty')).toHaveTextContent(
      "No rounds assigned today. Follow the school's manual patrol procedure."
    );
  });

  it('denies a round-only principal the visitor register without revealing existence', async () => {
    mockGet.mockRejectedValue(apiError(403, 'SECURITY.CAPABILITY.REQUIRED'));
    renderSecurityOps(<SecurityVisitorRegister />);
    expect(await screen.findByTestId('security-ops-denied')).toHaveTextContent(
      'You do not have access'
    );
  });

  it('denies a round-only principal incident summaries without revealing existence', async () => {
    mockGet.mockRejectedValue(apiError(403, 'SECURITY.CAPABILITY.REQUIRED'));
    renderSecurityOps(<SecurityIncidentReview />);
    expect(await screen.findByTestId('security-ops-denied')).toHaveTextContent(
      'You do not have access'
    );
  });

  it('shows the manual procedure and no round data during an outage', async () => {
    online.value = false;
    renderSecurityOps(<SecurityRoundsOverview />);
    expect(await screen.findByText(/Follow your school's manual procedure/)).toBeInTheDocument();
    expect(screen.getByTestId('security-ops-offline-banner')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show observations' })).toBeNull();
    expect(document.body.textContent ?? '').not.toMatch(COMPLETION_LANGUAGE);
  });
});
