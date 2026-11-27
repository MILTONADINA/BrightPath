/**
 * US-92.6 — Publish a reasoned, appealable placement outcome
 * (BP-BLUEPRINT-0622-AC-001). Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PLACEMENT_ID, apiError, placementRecord, renderScreen, routeGet } from './placementTestUtils';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ locale: { timezone: 'UTC' } }) }));

import PlacementDetail from '../PlacementDetail';

type PostCall = [string, Record<string, unknown>, { headers: Record<string, string> }];

const LOG = { id: '33333333-3333-4333-8333-333333333333', entry_date: '2026-03-02', week_number: 1, activities_description: 'Wiring' };
const PAST_END = placementRecord({ status: 'ongoing', placement_version: 6, end_date: '2026-02-01', attachment_logbooks: [LOG] });

const version = (n: number, overrides: Record<string, unknown> = {}) => ({
  id: `v${n}`, placement_id: PLACEMENT_ID, version_no: n, outcome_id: `o${n}`, outcome_kind: 'incomplete',
  basis: 'publication', appeal_id: null, appeal_decision: null, reason: `Statement ${n}`, published_by: 'u1',
  intent_id: `i${n}`, supersedes: null, created_at: '2026-10-01T10:00:00Z', ...overrides,
});

describe('US-92.6 placement outcome and result', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockGet.mockImplementation(routeGet({ placement: PAST_END }));
  });

  it('the end date passing produces no automatic completion or grade, only a prompt to decide', async () => {
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    expect(await screen.findByText(/The planned end date passed\. Decide the outcome with a reason; nothing is completed automatically\./)).toBeInTheDocument();
    expect(await screen.findByText(/No result has been published\. No grade or completion exists until one is\./)).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('completion needs evidence references; the reason is stated, never hidden', async () => {
    const user = userEvent.setup();
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    await user.click(await screen.findByRole('radio', { name: 'Completed' }));
    await user.type(screen.getByRole('textbox', { name: /^Reason/ }), 'All logs attested');
    expect(screen.getByRole('button', { name: 'Record outcome' })).toBeDisabled();
    expect(screen.getByText('Completion needs at least one evidence reference.')).toBeVisible();
  });

  it.each(['completed', 'incomplete', 'suspended', 'terminated'] as const)(
    'records a reasoned %s outcome bound to base_version and an intent',
    async (kind) => {
      mockPost.mockResolvedValueOnce({ data: { id: 'out1', placement_id: PLACEMENT_ID, outcome_kind: kind, base_version: 6, reason: 'r', evidence_refs: [], supersedes: null, created_at: '2026-11-01' } });
      const user = userEvent.setup();
      renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
      const label = kind.charAt(0).toUpperCase() + kind.slice(1);
      await user.click(await screen.findByRole('radio', { name: label }));
      await user.type(screen.getByRole('textbox', { name: /^Reason/ }), 'Decision with reason');
      await user.click(screen.getByRole('checkbox', { name: /Log entry 2026-03-02/ }));
      await user.click(screen.getByRole('button', { name: 'Record outcome' }));
      await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
      const [url, body, config] = mockPost.mock.calls[0] as PostCall;
      expect(url).toBe(`/tvet/attachments/${PLACEMENT_ID}/outcomes`);
      expect(body).toMatchObject({ base_version: 6, outcome_kind: kind, reason: 'Decision with reason', evidence_refs: [{ kind: 'log_entry', id: LOG.id }] });
      expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    },
  );

  it('an unmet completion rule is refused with a plain reason', async () => {
    mockPost.mockRejectedValueOnce(apiError(409, 'PLACEMENT.OUTCOME.RULE_UNMET', { unmet: [] }));
    const user = userEvent.setup();
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    await user.click(await screen.findByRole('radio', { name: 'Completed' }));
    await user.type(screen.getByRole('textbox', { name: /^Reason/ }), 'Done');
    await user.click(screen.getByRole('checkbox', { name: /Log entry/ }));
    await user.click(screen.getByRole('button', { name: 'Record outcome' }));
    expect(await screen.findByText(/Completion is not supported by the approved assessment rule/)).toBeInTheDocument();
  });

  it('publishes the session outcome against the latest result version with an idempotency key', async () => {
    mockGet.mockImplementation(routeGet({ placement: PAST_END, projection: { state: 'outcome_unpublished', result: null } }));
    mockPost
      .mockResolvedValueOnce({ data: { id: 'out9', placement_id: PLACEMENT_ID, outcome_kind: 'incomplete', base_version: 6, reason: 'r', evidence_refs: [], supersedes: null, created_at: '2026-11-01' } })
      .mockResolvedValueOnce({ data: version(1) });
    const user = userEvent.setup();
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    await user.click(await screen.findByRole('radio', { name: 'Incomplete' }));
    await user.type(screen.getByRole('textbox', { name: /^Reason/ }), 'Insufficient attested hours');
    await user.click(screen.getByRole('button', { name: 'Record outcome' }));
    await user.type(await screen.findByRole('textbox', { name: /Publication statement/ }), 'Published to learner');
    await user.click(screen.getByRole('button', { name: 'Publish result' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    const [url, body, config] = mockPost.mock.calls[1] as PostCall;
    expect(url).toBe(`/tvet/attachments/${PLACEMENT_ID}/results`);
    expect(body).toMatchObject({ outcome_id: 'out9', base_result_version: 0, reason: 'Published to learner' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('shows result versions with supersession history and the projection state', async () => {
    mockGet.mockImplementation(
      routeGet({
        placement: placementRecord({ status: 'incomplete', placement_version: 7 }),
        results: { items: [version(2, { supersedes: 'v1', basis: 'appeal_resolution', appeal_decision: 'varied', outcome_kind: 'terminated' }), version(1)], next_before_version: null },
        projection: { state: 'published', result: version(2) },
      }),
    );
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    expect(await screen.findByText(/Supersedes version 1 after an appeal \(varied\)/)).toBeInTheDocument();
    expect(screen.getByText('First result')).toBeInTheDocument();
    expect(screen.getByText(/Award\/grade projection: Published/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish result' })).toBeDisabled();
    expect(screen.getByText(/already published\. A change goes through an appeal/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Record outcome' })).toBeDisabled();
  });

  it('opens an appeal on the latest published version', async () => {
    mockGet.mockImplementation(
      routeGet({
        placement: placementRecord({ status: 'incomplete' }),
        results: { items: [version(1)], next_before_version: null },
        projection: { state: 'published', result: version(1) },
      }),
    );
    mockPost.mockResolvedValueOnce({ data: { id: 'ap1', placement_id: PLACEMENT_ID, result_version_id: 'v1', grounds: 'g', opened_by: 'u', intent_id: 'x', created_at: '2026-11-02' } });
    const user = userEvent.setup();
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    await user.type(await screen.findByRole('textbox', { name: /Grounds for appeal/ }), 'Supervisor logs were disputed');
    await user.click(screen.getByRole('button', { name: 'Open appeal' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, config] = mockPost.mock.calls[0] as PostCall;
    expect(url).toBe(`/tvet/attachments/${PLACEMENT_ID}/results/appeals`);
    expect(body).toMatchObject({ result_version_id: 'v1', grounds: 'Supervisor logs were disputed' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('a pending appeal blocks publication and a second appeal', async () => {
    mockGet.mockImplementation(
      routeGet({
        placement: placementRecord({ status: 'incomplete' }),
        results: { items: [version(1)], next_before_version: null },
        projection: { state: 'appeal_pending', result: null },
      }),
    );
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    expect(await screen.findByText(/An appeal is pending\. It must be resolved/)).toBeVisible();
    expect(screen.getByText('An appeal is already pending for this result.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Open appeal' })).toBeDisabled();
  });
});
