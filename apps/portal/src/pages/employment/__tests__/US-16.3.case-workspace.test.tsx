/**
 * US-16.3 — Commit a high-impact decision only through the approved process
 * (portal projection of BP-EMPLOYMENT-DECIDE-AC-001, -DISMISS-AC-001,
 * -REDUNDANCY-AC-001, -TERMINATION-AC-001).
 * The case workspace has seven tabs, each with denied and empty states; the
 * decider chooses the kind (nothing is derived from a category), and the commit
 * button stays disabled with the missing gates listed after a 422.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiError, renderAt, setOnline } from './employmentTestUtils';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

import CaseWorkspacePage from '../CaseWorkspacePage';

const WORKSPACE = {
  case: { id: 'case-0001-aaaa', status: 'under_review', received_on: '2026-11-01' },
  subject_staff_id: 'staff-1',
  responses: [],
  investigations: null,
  findings: [{ id: 'finding-0001', outcome: 'upheld', version: 1 }],
  decisions: [],
  appeals: [],
  exits: [],
};

function mockWorkspace(ws: unknown = WORKSPACE) {
  get.mockImplementation((url: string) =>
    Promise.resolve(url.endsWith('/evidence') ? { data: { data: [], meta: { hasMore: false, nextCursor: null } } } : { data: ws }),
  );
}

const renderCase = () => renderAt(<CaseWorkspacePage />, { path: '/employment/cases/:caseId', route: '/employment/cases/case-0001-aaaa' });

describe('US-16.3 case workspace and decision gates', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    setOnline(true);
  });

  it('shows all seven tabs and the evidence empty state', async () => {
    mockWorkspace();
    renderCase();
    const tabs = await screen.findAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['Evidence', 'Responses', 'Investigation', 'Findings', 'Decisions', 'Appeals', 'Exit']);
    expect(await screen.findByText(/no evidence recorded/i)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/staff/employment-complaints/case-0001-aaaa/workspace');
  });

  it('renders the denied state for a section the caller may not see and the empty state for an empty one', async () => {
    mockWorkspace();
    const user = userEvent.setup();
    renderCase();
    await user.click(await screen.findByRole('tab', { name: 'Investigation' }));
    expect(screen.getByTestId('denied-state')).toHaveTextContent(/investigations are not available to you/i);
    await user.click(screen.getByRole('tab', { name: 'Responses' }));
    expect(screen.getByText(/no response recorded/i)).toBeInTheDocument();
  });

  it('keeps the commit button disabled and lists the missing gates returned by a 422', async () => {
    mockWorkspace();
    post.mockRejectedValue(
      apiError(422, 'EMPLOYMENT.DECISION.GATES_MISSING', { missing_gates: ['employee_response_or_waiver', 'required_reviews_resolved'] }),
    );
    const user = userEvent.setup();
    renderCase();
    await user.click(await screen.findByRole('tab', { name: 'Decisions' }));

    const commit = screen.getByRole('button', { name: /record decision/i });
    expect(commit).toBeDisabled();

    await user.click(screen.getByLabelText(/decision type/i));
    await user.click(screen.getByRole('option', { name: /dismissal/i }));
    await user.click(screen.getByLabelText(/finding this rests on/i));
    await user.click(screen.getByRole('option', { name: /#finding-/ }));
    await user.type(screen.getByLabelText(/jurisdiction code/i), 'ke');
    await user.type(screen.getByLabelText(/reference to the written reasons/i), 'REASONS-7');
    fireEvent.change(screen.getByLabelText(/takes effect/i), { target: { value: '2026-12-01T09:00' } });
    expect(commit).toBeEnabled();

    await user.click(commit);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: /go back/i })).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: /record decision/i }));

    const gates = await screen.findByTestId('missing-gates');
    expect(within(gates).getByText(/employee's response, accommodation request or a recorded waiver/i)).toBeInTheDocument();
    expect(within(gates).getByText(/all required reviews resolved/i)).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: /record a decision/i })).getByRole('button', { name: /record decision/i })).toBeDisabled();

    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/staff/staff-1/employment-decisions');
    expect(body).toMatchObject({ decision_kind: 'dismissal', finding_id: 'finding-0001', jurisdiction: 'KE', reasons_ref: 'REASONS-7' });
    expect(body).not.toHaveProperty('category');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('prelists gates the workspace already reports as missing', async () => {
    mockWorkspace({ ...WORKSPACE, decision_missing_gates: ['case_investigation_opened'] });
    const user = userEvent.setup();
    renderCase();
    await user.click(await screen.findByRole('tab', { name: 'Decisions' }));
    expect(screen.getByText(/an investigation opened on the case/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /record decision/i })).toBeDisabled();
  });

  it('denies the whole workspace when the server refuses', async () => {
    get.mockRejectedValue(apiError(403, 'AUTH.FORBIDDEN'));
    renderCase();
    expect(await screen.findByTestId('denied-state')).toBeInTheDocument();
  });
});
