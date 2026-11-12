import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AssignSupervisorDialog } from './AssignSupervisorDialog';
import { eligibilityRows } from './eligibility-checks.helper';
import { parseResearchError } from './research-error.helper';
import { PROJECT_ID, STAFF_ID, apiError, renderWithQuery } from './research-supervision.test-utils';

// Row FR-018 (BP-BLUEPRINT-0606-001): workload and capacity are versioned and
// checked atomically at assignment (no five-to-ten default); a conflict is never
// ignored. The portal never pre-judges capacity: it shows the backend's answer.

const { post, get } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { post, get } }));
vi.mock('@/lib/api/university/dashboards', () => ({
  fetchDeptStaff: vi.fn().mockResolvedValue([{ id: STAFF_ID, users: { email: 'ada@uni.test' } }]),
}));

describe('FR-018 capacity and rule are decided by the backend at assignment', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
  });

  it('reports every check as not checked before an attempt, with no invented capacity figure', () => {
    renderWithQuery(
      <AssignSupervisorDialog open projectId={PROJECT_ID} projectTitle="P" currentVersion={1} online onClose={() => undefined} onAssigned={() => undefined} />,
    );
    expect(screen.getByText(/within their versioned capacity: not checked/i)).toBeInTheDocument();
    expect(screen.getByText(/remaining capacity is not reported by the server/i)).toBeInTheDocument();
    expect(screen.queryByText(/\d+\s*(of|\/)\s*\d+\s*(students|slots)/i)).not.toBeInTheDocument();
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
