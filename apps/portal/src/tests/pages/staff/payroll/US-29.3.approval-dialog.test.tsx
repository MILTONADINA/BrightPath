/**
 * US-29.3 (FR-001, FR-002, FR-032): independent approval binds the exact
 * cohort and calculation. The dialog shows both hashes, states that a
 * different principal must approve, manages focus, sends one intent with the
 * reviewed hashes, and discriminates refusals by code.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { intentOf, payrollRefusal, renderPayroll } from './payrollTestUtils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('react-i18next', async () => (await import('./payrollTestUtils')).i18nMock());

import { PayrollApprovalDialog } from '@/pages/staff/payroll/components/PayrollApprovalDialog';

const COHORT = 'sha256:cohort-1111';
const CALC = 'sha256:calc-2222';

function renderDialog(overrides: Partial<Parameters<typeof PayrollApprovalDialog>[0]> = {}) {
  const onApproved = vi.fn();
  renderPayroll(
    <PayrollApprovalDialog
      open
      onClose={vi.fn()}
      runId="run-9"
      cohortDigest={COHORT}
      calculationDigest={CALC}
      preparerId="preparer-1"
      currentPrincipalId="approver-2"
      onApproved={onApproved}
      {...overrides}
    />,
  );
  return { onApproved };
}

const approveButton = () => screen.getByRole('button', { name: 'Approve' });
const reviewCheck = () => screen.getByRole('checkbox', { name: 'I reviewed this cohort and this calculation.' });

beforeEach(() => {
  vi.stubEnv('VITE_FF_PAYROLL_PORTAL', 'true');
  api.post.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe('US-29.3 approval dialog', () => {
  it('shows both hashes and states that a different principal must approve', () => {
    renderDialog();
    const dialog = screen.getByRole('dialog', { name: 'Approve this payroll run' });
    expect(dialog).toHaveTextContent('A different person from the preparer must approve this run.');
    expect(screen.getByTestId('payroll-approve-hashes')).toHaveTextContent(COHORT);
    expect(screen.getByTestId('payroll-approve-hashes')).toHaveTextContent(CALC);
    expect(screen.getByText('Cohort hash:')).toBeInTheDocument();
    expect(screen.getByText('Calculation hash:')).toBeInTheDocument();
  });

  it('moves focus into the dialog title when it opens', async () => {
    renderDialog();
    await waitFor(() => expect(document.activeElement).toHaveAttribute('id', 'payroll-approve-title'));
  });

  it('requires an explicit review confirmation before approval', () => {
    renderDialog();
    expect(approveButton()).toBeDisabled();
    fireEvent.click(reviewCheck());
    expect(approveButton()).toBeEnabled();
  });

  it('blocks the preparer from approving their own run before any request', () => {
    renderDialog({ currentPrincipalId: 'preparer-1' });
    expect(screen.getByTestId('payroll-approve-own-run')).toHaveTextContent(
      'You prepared this run, so you cannot approve it.',
    );
    expect(reviewCheck()).toBeDisabled();
    expect(approveButton()).toBeDisabled();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('sends the reviewed hashes with one intent id in header and body', async () => {
    const approval = {
      runId: 'run-9', runVersion: 1, approverId: 'approver-2', cohortDigest: COHORT,
      calculationDigest: CALC, approvedAt: '2026-11-12T10:00:00Z', status: 'APPROVED', invalidatedReason: null,
    };
    api.post.mockResolvedValueOnce({ data: { approval, replay: false } });
    const { onApproved } = renderDialog();
    fireEvent.click(reviewCheck());
    fireEvent.click(approveButton());
    await waitFor(() => expect(onApproved).toHaveBeenCalledWith({ approval, replay: false }));

    const [path, body] = api.post.mock.calls[0];
    expect(path).toBe('/payroll/runs/run-9/approvals');
    expect(body).toMatchObject({ cohortDigest: COHORT, calculationDigest: CALC });
    expect(body).not.toHaveProperty('intent_id');
    expect(intentOf(api.post.mock.calls[0], 'intentId')).toMatch(/[0-9a-f-]{36}/);
  });

  it('keeps the same intent id when retrying after a lost response', async () => {
    api.post.mockRejectedValueOnce(Object.assign(new Error('Network Error'), { code: 'ECONNABORTED' }));
    api.post.mockResolvedValueOnce({ data: { approval: { status: 'APPROVED' }, replay: true } });
    const { onApproved } = renderDialog();
    fireEvent.click(reviewCheck());
    fireEvent.click(approveButton());
    // INV-VERIFY-191: the lost answer is an unconfirmed save state, not the generic load error.
    await screen.findByTestId('payroll-unconfirmed');
    fireEvent.click(approveButton());
    await waitFor(() => expect(onApproved).toHaveBeenCalled());
    expect(intentOf(api.post.mock.calls[1], 'intentId')).toBe(intentOf(api.post.mock.calls[0], 'intentId'));
  });

  it('uses a new intent after a step-up refusal, so the re-authenticated attempt is not a replay', async () => {
    api.post.mockRejectedValueOnce(payrollRefusal(403, 'payroll.step_up_required'));
    api.post.mockResolvedValueOnce({ data: { approval: { status: 'APPROVED' }, replay: false } });
    const { onApproved } = renderDialog();
    fireEvent.click(reviewCheck());
    fireEvent.click(approveButton());
    await screen.findByText('Confirm your identity again before this step, then retry.');
    fireEvent.click(approveButton());
    await waitFor(() => expect(onApproved).toHaveBeenCalled());
    expect(intentOf(api.post.mock.calls[1], 'intentId')).not.toBe(intentOf(api.post.mock.calls[0], 'intentId'));
  });

  it.each([
    [403, 'payroll.self_approval_denied', 'You prepared this run, so you cannot approve it. Ask another approver.'],
    [409, 'payroll.approval_stale', 'The run changed after review. Review the new version before approving or exporting.'],
    // Same 403 status as self-approval: the code, not the status, decides the message.
    [403, 'payroll.approval_stale', 'The run changed after review. Review the new version before approving or exporting.'],
    [403, 'payroll.step_up_required', 'Confirm your identity again before this step, then retry.'],
  ])('maps HTTP %s with code %s to its message', async (status, code, message) => {
    api.post.mockRejectedValueOnce(payrollRefusal(status, code));
    renderDialog();
    fireEvent.click(reviewCheck());
    fireEvent.click(approveButton());
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it('renders the disabled state when the operation is not admitted', async () => {
    api.post.mockRejectedValueOnce(payrollRefusal(404, 'RELEASE.OPERATION.DISABLED'));
    renderDialog();
    fireEvent.click(reviewCheck());
    fireEvent.click(approveButton());
    expect(await screen.findByTestId('payroll-disabled')).toBeInTheDocument();
  });

  it('renders the denied state for a missing payroll capability', async () => {
    api.post.mockRejectedValueOnce(payrollRefusal(403, 'payroll.capability_required'));
    renderDialog();
    fireEvent.click(reviewCheck());
    fireEvent.click(approveButton());
    expect(await screen.findByTestId('payroll-denied')).toHaveTextContent('You do not have payroll access for this school.');
  });
});
