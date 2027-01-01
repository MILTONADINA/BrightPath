import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AssignSupervisorDialog } from './AssignSupervisorDialog';
import { eligibilityRows } from './eligibility-checks.helper';
import { parseResearchError } from './research-error.helper';
import { PROJECT_ID, STAFF_ID, apiError, renderWithQuery } from './research-supervision.test-utils';

// Row FR-018 (BP-BLUEPRINT-0606-001): workload and capacity are versioned and
// checked atomically at assignment (no five-to-ten default); a conflict is never
// ignored. The portal never pre-judges capacity: it shows the backend's answer,
// and the capacity gauge shows the backend's versioned rule and load, never a default.

const { post, get, staffId } = vi.hoisted(() => ({
  post: vi.fn(),
  get: vi.fn(),
  // Same value as STAFF_ID. The mock factory is hoisted above imports, so it cannot read STAFF_ID.
  staffId: '22222222-2222-4222-8222-222222222222',
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { post, get } }));
vi.mock('@/pages/academic/enrolment/useActingSchool', () => ({
  useActingSchool: () => ({ organizationId: 'school-1', personId: 'me', ownGrants: { isLoading: false } }),
}));

function capacityView(overrides: Record<string, unknown> = {}) {
  return {
    project_id: PROJECT_ID,
    supervisor_id: STAFF_ID,
    state: 'WITHIN_CAPACITY',
    rule: { id: 'rule-7', version: 7, capacity: 4, valid_from: '2026-01-01T00:00:00.000Z', valid_to: null },
    active_count: 1,
    remaining: 3,
    conflicts: { declared_with_student: false },
    as_of: '2026-11-12T09:00:00.000Z',
    ...overrides,
  };
}

describe('FR-018 capacity and rule are decided by the backend at assignment', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
    get.mockImplementation((url: string) =>
      url.endsWith('/people') ? Promise.resolve({ data: { items: [{ id: staffId, label: 'ada@uni.test' }], next_cursor: null } })
        : url.endsWith('/supervision-capacity') ? Promise.resolve({ data: capacityView() }) : Promise.reject(apiError(404, 'RESOURCE.NOT_FOUND')),
    );
  });

  it('reports every check as not checked before an attempt, with no invented capacity figure', () => {
    renderWithQuery(
      <AssignSupervisorDialog open projectId={PROJECT_ID} projectTitle="P" currentVersion={1} online onClose={() => undefined} onAssigned={() => undefined} />,
    );
    expect(screen.getByText(/within their versioned capacity: not checked/i)).toBeInTheDocument();
    expect(screen.getByText(/choose a supervisor to see their capacity/i)).toBeInTheDocument();
    expect(screen.queryByText(/\d+\s*(of|\/)\s*\d+\s*(students|slots|supervision places)/i)).not.toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith(expect.stringContaining('/supervision-capacity'), expect.anything());
  });

  it('shows the chosen supervisor gauge with the rule version from the backend, not a default', async () => {
    const user = userEvent.setup();
    renderWithQuery(
      <AssignSupervisorDialog open projectId={PROJECT_ID} projectTitle="P" currentVersion={1} online onClose={() => undefined} onAssigned={() => undefined} />,
    );
    await user.click(screen.getByRole('combobox', { name: /supervisor/i }));
    await user.click(await screen.findByRole('option', { name: 'ada@uni.test' }));
    expect(await screen.findByText(/rule version 7: 1 of 4 supervision places used \(3 remaining\)/i)).toBeInTheDocument();
    expect(screen.getByText('Within capacity')).toBeInTheDocument();
    const call = get.mock.calls.find((c) => String(c[0]).endsWith('/supervision-capacity'));
    expect(call?.[0]).toBe(`/university/research/${PROJECT_ID}/supervision-capacity`);
    expect((call?.[1] as { params: Record<string, string> }).params).toEqual({ supervisor_id: STAFF_ID });
  });

  it('shows a missing programme rule in the gauge as pending with no capacity number', async () => {
    get.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/people') ? { data: { items: [{ id: staffId, label: 'ada@uni.test' }], next_cursor: null } } : { data: capacityView({ state: 'RULE_MISSING', rule: null, remaining: null, active_count: 2 }) }),
    );
    const user = userEvent.setup();
    renderWithQuery(
      <AssignSupervisorDialog open projectId={PROJECT_ID} projectTitle="P" currentVersion={1} online onClose={() => undefined} onAssigned={() => undefined} />,
    );
    await user.click(screen.getByRole('combobox', { name: /supervisor/i }));
    await user.click(await screen.findByRole('option', { name: 'ada@uni.test' }));
    expect(await screen.findByText(/pending: no programme rule/i)).toBeInTheDocument();
    expect(screen.queryByText(/supervision places used/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('never ignores a declared conflict: the gauge warns in words before an attempt', async () => {
    get.mockImplementation((url: string) =>
      Promise.resolve(url.endsWith('/people') ? { data: { items: [{ id: staffId, label: 'ada@uni.test' }], next_cursor: null } } : { data: capacityView({ conflicts: { declared_with_student: true } }) }),
    );
    const user = userEvent.setup();
    renderWithQuery(
      <AssignSupervisorDialog open projectId={PROJECT_ID} projectTitle="P" currentVersion={1} online onClose={() => undefined} onAssigned={() => undefined} />,
    );
    await user.click(screen.getByRole('combobox', { name: /supervisor/i }));
    await user.click(await screen.findByRole('option', { name: 'ada@uni.test' }));
    expect(await screen.findByText(/conflict declared/i)).toBeInTheDocument();
    expect(screen.getByText(/declared a conflict of interest with this student/i)).toBeInTheDocument();
  });

  it('shows CAPACITY_EXCEEDED with the spec copy and marks only the capacity check refused', async () => {
    post.mockRejectedValueOnce(apiError(409, 'RESEARCH.CAPACITY.EXCEEDED', { pendingDecision: null, continuityRequired: false }));
    const user = userEvent.setup();
    renderWithQuery(
      <AssignSupervisorDialog open projectId={PROJECT_ID} projectTitle="P" currentVersion={1} online onClose={() => undefined} onAssigned={() => undefined} />,
    );
    await user.click(screen.getByRole('combobox', { name: /supervisor/i }));
    await user.click(await screen.findByRole('option', { name: 'ada@uni.test' }));
    await user.type(screen.getByLabelText(/reason for this assignment/i), 'Workload review done');
    await user.click(screen.getByRole('button', { name: /^assign$/i }));
    expect(await screen.findByText('This assignment cannot be made: the supervisor has reached their capacity.')).toBeInTheDocument();
    expect(screen.getByText(/within their versioned capacity: refused/i)).toBeInTheDocument();
    expect(screen.getByText(/holds a current qualification: not reached/i)).toBeInTheDocument();
  });

  it('shows a missing programme rule as pending, never as a default', async () => {
    post.mockRejectedValueOnce(apiError(409, 'RESEARCH.RULE.NOT_CONFIGURED', { pendingDecision: 'programme supervision rule', continuityRequired: false }));
    const user = userEvent.setup();
    renderWithQuery(
      <AssignSupervisorDialog open projectId={PROJECT_ID} projectTitle="P" currentVersion={1} online onClose={() => undefined} onAssigned={() => undefined} />,
    );
    await user.click(screen.getByRole('combobox', { name: /supervisor/i }));
    await user.click(await screen.findByRole('option', { name: 'ada@uni.test' }));
    await user.type(screen.getByLabelText(/reason for this assignment/i), 'x');
    await user.click(screen.getByRole('button', { name: /^assign$/i }));
    expect(await screen.findByText(/no current approved rule for it\. nothing has been assumed/i)).toBeInTheDocument();
    expect(screen.getByText(/waiting for programme supervision rule/i)).toBeInTheDocument();
  });

  it('disables assignment while offline', async () => {
    renderWithQuery(
      <AssignSupervisorDialog open projectId={PROJECT_ID} projectTitle="P" currentVersion={1} online={false} onClose={() => undefined} onAssigned={() => undefined} />,
    );
    await waitFor(() => expect(screen.getByRole('button', { name: /^assign$/i })).toBeDisabled());
    expect(post).not.toHaveBeenCalled();
  });

  it('maps a capacity refusal onto the capacity check only (pure helper)', () => {
    const rows = eligibilityRows({ kind: 'refused', error: parseResearchError(apiError(409, 'RESEARCH.CAPACITY.EXCEEDED')) });
    expect(rows.find((row) => row.id === 'capacity')?.outcome).toBe('failed');
    expect(rows.filter((row) => row.outcome === 'passed')).toHaveLength(0);
  });
});
