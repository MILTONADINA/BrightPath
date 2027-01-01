import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import OperationEvidence from './OperationEvidence';
import { describeReason } from './operation-evidence-api';

// Rows US-55.3 / US-55.4 (feature 55): the reviewer view shows the backend
// evaluator's verdicts, per-link text labels (Present / Missing / Stale),
// the incompleteness reason, keyset pages of at most 100 and a sortable,
// keyboard-accessible table. The denied state is today's expected state.

const { get, online } = vi.hoisted(() => ({ get: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get } }));
// The recorder has its own file (OperationEvidenceRecorder.test.tsx).
vi.mock('./OperationEvidenceRecorder', () => ({ OperationEvidenceRecorder: () => null }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const LINKS = ['requirement', 'acceptance', 'decision', 'implementation', 'evidence', 'signal', 'recovery'];
const all = (status: string) => Object.fromEntries(LINKS.map((l) => [l, status]));

const STALE_OP = {
  operation_id: 'students.create',
  acceptance: 'incomplete',
  completion: 'incomplete',
  links: all('stale'),
  evidence: { authorization_mutation: 'stale' },
  reasons: ['chain_stale:implementation', 'evidence_stale:authorization_mutation'],
};
const NO_SIGNAL = {
  operation_id: 'attendance.mark',
  acceptance: 'accepted',
  completion: 'incomplete',
  links: { ...all('present'), signal: 'missing' },
  evidence: {},
  reasons: ['chain_missing:signal'],
};

function page(data: unknown[], next: string | null = null) {
  return { data: { data, next_cursor: next, artifact_bound: true, activates: false } };
}

describe('US-55.3 US-55.4 OperationEvidence', () => {
  beforeEach(() => {
    get.mockReset();
    online.value = true;
  });

  it('US-55.3 a stale artifact binding is shown as Stale text with the evaluator reason', async () => {
    get.mockResolvedValueOnce(page([STALE_OP]));
    render(<OperationEvidence />);
    const row = (await screen.findByText('students.create')).closest('tr') as HTMLElement;
    expect(within(row).getAllByText('Stale')).toHaveLength(LINKS.length);
    expect(within(row).getAllByText('Incomplete')).toHaveLength(2);
    expect(within(row).getByText(describeReason('chain_stale:implementation'))).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/audit/operation-evidence', { params: { limit: 25 } });
  });

  it('US-55.4 a missing production signal keeps the operation incomplete and says why', async () => {
    get.mockResolvedValueOnce(page([NO_SIGNAL]));
    render(<OperationEvidence />);
    const row = (await screen.findByText('attendance.mark')).closest('tr') as HTMLElement;
    expect(within(row).getByText('Missing')).toBeInTheDocument();
    expect(within(row).getByText('Accepted')).toBeInTheDocument();
    expect(within(row).getByText('Missing production signal')).toBeInTheDocument();
  });

  it('US-55.3 the table sorts from a keyboard-reachable control', async () => {
    get.mockResolvedValueOnce(page([STALE_OP, NO_SIGNAL]));
    render(<OperationEvidence />);
    await screen.findByText('students.create');
    const sort = screen.getByRole('button', { name: /operation/i });
    sort.focus();
    expect(sort).toHaveFocus();
    let ids = screen.getAllByRole('rowheader').map((c) => c.textContent);
    expect(ids).toEqual(['attendance.mark', 'students.create']);
    fireEvent.click(sort);
    ids = screen.getAllByRole('rowheader').map((c) => c.textContent);
    expect(ids).toEqual(['students.create', 'attendance.mark']);
  });

  it('US-55.4 keyset pagination sends the cursor and never more than 100', async () => {
    get.mockResolvedValueOnce(page([NO_SIGNAL], 'attendance.mark'));
    get.mockResolvedValueOnce(page([STALE_OP]));
    render(<OperationEvidence />);
    await screen.findByText('attendance.mark');
    fireEvent.click(screen.getByRole('button', { name: /next page/i }));
    await screen.findByText('students.create');
    expect(get).toHaveBeenLastCalledWith('/audit/operation-evidence', {
      params: { limit: 25, after: 'attendance.mark' },
    });
    for (const call of get.mock.calls) expect(call[1].params.limit).toBeLessThanOrEqual(100);
  });

  it('US-55.3 denied, offline and empty states are distinct', async () => {
    get.mockRejectedValueOnce(
      Object.assign(new Error('x'), {
        response: { status: 403, data: { error: { code: 'OPERATION.NOT_PERMITTED' } } },
      }),
    );
    const { unmount } = render(<OperationEvidence />);
    expect(await screen.findByText(/access not granted/i)).toBeInTheDocument();
    unmount();

    online.value = false;
    const offline = render(<OperationEvidence />);
    expect(await screen.findByText(/you are offline/i)).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(1);
    offline.unmount();

    online.value = true;
    get.mockResolvedValueOnce(page([]));
    render(<OperationEvidence />);
    await waitFor(() =>
      expect(screen.getByText(/no operation evidence has been recorded/i)).toBeInTheDocument(),
    );
  });
});

describe("AC-J140: publishing evidence", () => {
  it("says it is not available, names the missing decision and offers no form", () => {
    render(<OperationEvidence />);
    expect(screen.getByTestId("evidence-publishing-unavailable")).toHaveTextContent(
      "Publishing evidence is not available. It is not yet decided who owns the server pipeline",
    );
    expect(screen.queryByRole("button", { name: /publish/i })).not.toBeInTheDocument();
  });
});
