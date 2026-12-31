/**
 * J129 / J131 (feature 33 FR-029, FR-030): the entry procedure and retention
 * policy screens draft, publish and read through the published routes. A
 * failed read is never shown as an empty list.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { UUID_RE, apiError, keyset, ok, renderSecurityOps } from './security-ops-test-utils';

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

const DRAFT_ID = '88888888-8888-4888-8888-888888888888';
const draft = {
  id: DRAFT_ID,
  retention_class: 'visitor-standard',
  reason: 'gate review',
  base_version: 0,
  created_at: '2026-12-01T08:00:00.000Z',
  published: false,
  required_fields: ['phone'],
  day_boundary_minutes: 0,
  record_kind: 'visitor_entry',
  period_days: 7,
};

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const screens = [
  {
    name: 'J129 entry procedure',
    Screen: SecurityEntryProcedures,
    base: '/security-ops/entry-procedures',
    fill: () => {
      fireEvent.click(screen.getByRole('checkbox', { name: 'Phone number' }));
      type(/^Retention class/, 'visitor-standard');
      type(/^Day boundary/, '0');
    },
    body: {
      required_fields: ['phone'],
      retention_class: 'visitor-standard',
      day_boundary_minutes: 0,
    },
  },
  {
    name: 'J131 retention policy',
    Screen: SecurityRetentionPolicies,
    base: '/security-ops/retention-policies',
    fill: () => {
      type(/^Retention class/, 'class-a');
      type(/^Days kept/, '7');
    },
    body: { record_kind: 'incident_evidence', retention_class: 'class-a', period_days: 7 },
  },
];

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  mockGet.mockImplementation((path: string) =>
    Promise.resolve(keyset(path.endsWith('/drafts') ? [draft] : []))
  );
});

describe.each(screens)('$name screen', ({ Screen, base, fill, body }) => {
  it('saves a draft of the values typed, under a client intent id', async () => {
    mockPost.mockResolvedValue(ok(draft));
    renderSecurityOps(<Screen />);
    await screen.findByText('Awaiting approval');
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
    fill();
    type(/^Reason$/, 'counsel advice');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const [path, sent] = mockPost.mock.calls[0];
    expect(path).toBe(`${base}/drafts`);
    expect(sent).toEqual({
      ...body,
      reason: 'counsel advice',
      intent_id: expect.stringMatching(UUID_RE),
    });
  });

  it('publishes the listed draft and keeps the intent for a retry', async () => {
    mockPost.mockRejectedValue(apiError(403, 'SECURITY.VERSION.APPROVER_REQUIRED'));
    renderSecurityOps(<Screen />);
    await screen.findByText('Awaiting approval');
    type(/^Reason for publishing/, 'approved');
    const publish = screen.getByRole('button', { name: 'Publish as approver' });
    fireEvent.click(publish);
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(publish).toBeEnabled());
    fireEvent.click(publish);
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    const [[path, first], [, second]] = mockPost.mock.calls;
    expect(path).toBe(`${base}/drafts/${DRAFT_ID}/publish`);
    expect(first).toEqual({ intent_id: expect.stringMatching(UUID_RE), reason: 'approved' });
    expect(second).toEqual(first);
  });

  it('shows a failed version read as failed, never as nothing published', async () => {
    mockGet.mockImplementation((path: string) =>
      path.endsWith('/versions')
        ? Promise.reject(apiError(500, 'INTERNAL'))
        : Promise.resolve(keyset([draft]))
    );
    renderSecurityOps(<Screen />);
    expect(await screen.findByTestId('security-ops-save-unreachable')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByText('Nothing has been published yet.')).not.toBeInTheDocument();
  });
});
