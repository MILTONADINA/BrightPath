import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AssignSupervisorDialog } from './AssignSupervisorDialog';
import { PROJECT_ID, STAFF_ID, UUID_PATTERN, apiError, lastPost, renderWithQuery } from './research-supervision.test-utils';

// Row FR-004 (BP-BLUEPRINT-0596-001): a supervisor lacking current qualification
// or with a conflict cannot approve supervision; an authorized approval binds the
// examined proposal version and a reason.

const { post, get, staffId } = vi.hoisted(() => ({
  post: vi.fn(),
  get: vi.fn(),
  staffId: '22222222-2222-4222-8222-222222222222',
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { post, get } }));
vi.mock('@/pages/academic/enrolment/useActingSchool', () => ({
  useActingSchool: () => ({ organizationId: 'school-1', personId: 'me', ownGrants: { isLoading: false } }),
}));

async function fillAndSubmit(reason = 'Methods expertise matches the proposal') {
  const user = userEvent.setup();
  await user.click(screen.getByRole('combobox', { name: /supervisor/i }));
  await user.click(await screen.findByRole('option', { name: 'ada@uni.test' }));
  await user.type(screen.getByLabelText(/reason for this assignment/i), reason);
  await user.click(screen.getByRole('button', { name: /^assign$/i }));
}

function renderDialog(currentVersion: number | null = 3, online = true) {
  return renderWithQuery(
    <AssignSupervisorDialog
      open
      projectId={PROJECT_ID}
      projectTitle="Soil salinity in coastal farms"
      currentVersion={currentVersion}
      online={online}
      onClose={() => undefined}
      onAssigned={() => undefined}
    />,
  );
}

describe('FR-004 supervisor approval binds version and reason; ineligible or conflicted supervisors are refused', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
    get.mockImplementation(async (url: string) => {
      if (url.endsWith('/people')) return { data: { items: [{ id: staffId, label: 'ada@uni.test' }], next_cursor: null } };
      throw apiError(404, 'RESOURCE.NOT_FOUND', null, 'req-gauge');
    });
  });

  it('keeps Assign disabled without a proposal version and says it is waiting for one', () => {
    renderDialog(null);
    expect(screen.getByText(/waiting for a proposal version/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^assign$/i })).toBeDisabled();
  });

  it('sends the current proposal version, the reason, an intent_id and the same Idempotency-Key', async () => {
    post.mockResolvedValueOnce({
      data: {
        id: 'a1', project_id: PROJECT_ID, supervisor_id: STAFF_ID, role: 'supervisor',
        valid_from: '2026-11-12T10:00:00.000Z', valid_to: null, rule_version: 4, proposal_version: 3,
      },
    });
    renderDialog(3);
    await fillAndSubmit();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const { url, body, headers } = lastPost(post);
    expect(url).toBe(`/university/research/${PROJECT_ID}/supervisors`);
    expect(body).toMatchObject({ supervisor_id: STAFF_ID, role: 'supervisor', proposal_version: 3, reason: 'Methods expertise matches the proposal' });
    expect(body.intent_id).toMatch(UUID_PATTERN);
    expect(headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/supervision rule version 4, bound to proposal version 3/i)).toBeInTheDocument();
  });

  it('shows SUPERVISOR_NOT_ELIGIBLE as a plain-language reason and marks the qualification check refused', async () => {
    post.mockRejectedValueOnce(apiError(409, 'RESEARCH.SUPERVISOR.NOT_ELIGIBLE', { pendingDecision: null, continuityRequired: false }));
    renderDialog(3);
    await fillAndSubmit();
    expect(await screen.findByText(/does not hold a current qualification/i)).toBeInTheDocument();
    expect(screen.getByText(/supervisor holds a current qualification: refused/i)).toBeInTheDocument();
    expect(screen.getByText(/correlation id: req-abc-123/i)).toBeInTheDocument();
  });

  it('shows CONFLICT_OF_INTEREST in words with the continuity requirement', async () => {
    post.mockRejectedValueOnce(apiError(409, 'RESEARCH.CONFLICT.OF_INTEREST', { pendingDecision: null, continuityRequired: true }));
    renderDialog(3);
    await fillAndSubmit();
    expect(await screen.findByText(/a conflict of interest was declared or detected/i)).toBeInTheDocument();
    expect(screen.getByText(/no declared or detected conflict of interest: refused/i)).toBeInTheDocument();
    expect(screen.getByText(/continuity of supervision must be arranged/i)).toBeInTheDocument();
  });

  it('shows a stale version refusal with the current version', async () => {
    post.mockRejectedValueOnce(apiError(409, 'RESEARCH.VERSION.CONFLICT', { currentVersion: 4 }));
    renderDialog(3);
    await fillAndSubmit();
    expect(await screen.findByText(/the proposal changed elsewhere/i)).toBeInTheDocument();
    expect(screen.getByText(/the current proposal version is 4/i)).toBeInTheDocument();
  });

  it('keeps the same intent when the same assignment is retried after a lost response', async () => {
    post.mockRejectedValueOnce({ message: 'Network Error' }).mockResolvedValueOnce({
      data: { id: 'a1', project_id: PROJECT_ID, supervisor_id: STAFF_ID, role: 'supervisor', valid_from: '2026-11-12T10:00:00.000Z', valid_to: null, rule_version: 4, proposal_version: 3 },
    });
    renderDialog(3);
    await fillAndSubmit();
    expect((await screen.findAllByText(/not confirmed: the connection was lost/i)).length).toBeGreaterThan(0);
    const first = lastPost(post).body.intent_id;
    await userEvent.setup().click(screen.getByRole('button', { name: /^assign$/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(lastPost(post).body.intent_id).toBe(first);
  });
});
