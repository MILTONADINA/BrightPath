/**
 * J129 / J131 (feature 33 FR-029, FR-030): the visitor entry procedure and the
 * retention policy screens draft, publish and read through the published
 * routes, and never show a failed or refused read as an empty list.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { apiError, keyset, ok, renderSecurityOps, UUID_RE } from './security-ops-test-utils';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import SecurityEntryProcedures from './SecurityEntryProcedures';
import SecurityRetentionPolicies from './SecurityRetentionPolicies';

const DRAFT_ID = '66666666-6666-4666-8666-666666666666';
const row = {
  id: DRAFT_ID,
  retention_class: 'class-a',
  reason: 'gate review',
  base_version: 0,
  created_at: '2026-11-12T08:00:00.000Z',
  published: false,
  required_fields: ['phone'],
  day_boundary_minutes: 0,
  record_kind: 'incident_evidence',
  period_days: 7,
};

const SCREENS = [
  { job: 'J129', Screen: SecurityEntryProcedures, path: '/security-ops/entry-procedures' },
  { job: 'J131', Screen: SecurityRetentionPolicies, path: '/security-ops/retention-policies' },
];

const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  mockPost.mockResolvedValue(ok({ id: DRAFT_ID, version: 1 }));
  mockGet.mockImplementation((path: string) =>
    Promise.resolve(keyset(path.endsWith('/drafts') ? [row] : [])),
  );
});

describe.each(SCREENS)('$job screen', ({ job, Screen, path }) => {
  it('saves a draft and publishes a listed one with client intent ids', async () => {
    renderSecurityOps(<Screen />);
    await screen.findByText('Awaiting approval');
    if (job === 'J129') {
      type('Retention class', 'class-a');
      type(/Day boundary/, '0');
    } else {
      type('Retention class', 'class-a');
      type('Days kept', '7');
    }
    type('Reason', 'gate review');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost.mock.calls[0][0]).toBe(`${path}/drafts`);
    expect(mockPost.mock.calls[0][1].intent_id).toMatch(UUID_RE);

    type('Reason for publishing', 'approved');
    fireEvent.click(screen.getByRole('button', { name: 'Publish as approver' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(mockPost.mock.calls[1][0]).toBe(`${path}/drafts/${DRAFT_ID}/publish`);
    expect(mockPost.mock.calls[1][1]).toMatchObject({ reason: 'approved' });
  });

  it('shows a failed read as a failure with a retry, never as empty', async () => {
    mockGet.mockImplementation((p: string) =>
      p.endsWith('/drafts')
        ? Promise.resolve(keyset([]))
        : Promise.reject(apiError(409, 'SECURITY.VERSION.STALE')),
    );
    renderSecurityOps(<Screen />);
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    expect(screen.queryByText('Nothing has been published yet.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it("says the release does not offer it when the operation is disabled", async () => {
    mockGet.mockRejectedValue(apiError(404, 'RELEASE.OPERATION.DISABLED'));
    renderSecurityOps(<Screen />);
    expect(
      await screen.findByText("This is not available in your school's release."),
    ).toBeInTheDocument();
    expect(screen.queryByText('No drafts yet.')).not.toBeInTheDocument();
  });
});
