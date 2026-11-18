/**
 * US-04.6: Correction / withdrawal / appeal screen.
 * BP-APPLICATION-CORRECT-AC-001, BP-APPLICATION-WITHDRAW-AC-001, BP-APPLICATION-APPEAL-AC-001.
 * Stale-base conflict view; reason required; appeal notice shows the current
 * version; conflicted-reviewer error; only applicant authority withdraws.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import CorrectionWithdrawalAppeal from '@/pages/admissions/CorrectionWithdrawalAppeal';
import { APP_ID, DECISION_ID, ORG, apiError, postCall, readModel, renderAt } from './admissions-test-utils';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => mockGet(...a), post: (...a: unknown[]) => mockPost(...a) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    getCurrentOrganizationId: () => '11111111-1111-4111-8111-111111111111',
    user: { id: '66666666-6666-4666-8666-666666666666' },
  }),
}));

const APPEAL_ID = 'abababab-abab-4bab-8bab-abababababab';
const show = () =>
  renderAt(`/admissions/applications/${APP_ID}/changes`, '/admissions/applications/:id/changes', <CorrectionWithdrawalAppeal />);

describe('US-04.6 Correction, withdrawal and appeal screen', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockGet.mockResolvedValue({ data: readModel() });
  });

  it('requires a reason before a correction is sent', async () => {
    show();
    fireEvent.click(await screen.findByLabelText('Evidence changed'));
    fireEvent.click(screen.getByRole('button', { name: 'Record correction' }));
    expect(await screen.findByText('Give a reason.')).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('sends a correction bound to the read version with one intent', async () => {
    mockPost.mockResolvedValueOnce({ data: { id: 'c1', correction_version: 1 } });
    show();
    fireEvent.click(await screen.findByLabelText('Evidence changed'));
    fireEvent.change(screen.getByLabelText(/^Reason\W*$/), { target: { value: 'Birth certificate re-issued' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record correction' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const { path, body, headers } = postCall(mockPost);
    expect(path).toBe(`/admissions/applications/${APP_ID}/corrections`);
    expect(body).toMatchObject({
      organization_id: ORG, base_version: 3, correction_kind: 'EVIDENCE_CHANGED', reason: 'Birth certificate re-issued',
    });
    expect(headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('shows the stale-base conflict view and blocks resubmission until reload', async () => {
    mockPost.mockRejectedValueOnce(apiError(409, 'ADMISSIONS.CORRECTION.STALE_BASE'));
    show();
    fireEvent.click(await screen.findByLabelText('Mistaken identity'));
    fireEvent.change(screen.getByLabelText(/^Reason\W*$/), { target: { value: 'Wrong child' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record correction' }));
    const view = await screen.findByTestId('admissions-stale-base');
    expect(view).toHaveTextContent('You were working from version 3. Nothing was changed.');
    expect(screen.getByRole('button', { name: 'Record correction' })).toBeDisabled();
    fireEvent.click(within(view).getByRole('button', { name: 'Reload current version' }));
    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(2));
  });

  it('confirms withdrawal in a keyboard-complete dialog and shows the authority refusal', async () => {
    mockPost.mockRejectedValueOnce(apiError(403, 'FORBIDDEN'));
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw…' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Withdraw' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(postCall(mockPost).path).toBe(`/admissions/applications/${APP_ID}/withdrawal`);
    expect(postCall(mockPost).body).toEqual({ intent_id: expect.any(String), organization_id: ORG });
    const refusals = await screen.findAllByText(/Only the applicant or their authorized representative can withdraw/);
    expect(refusals.length).toBeGreaterThanOrEqual(2);
  });

  it('closes the withdrawal dialog with Escape without sending anything', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw…' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('shows the appeal notice with the current application and decision versions', async () => {
    show();
    const notice = await screen.findByTestId('admissions-appeal-notice');
    expect(notice).toHaveTextContent('Current application version: 3');
    expect(notice).toHaveTextContent('decision version 1');
    expect(notice).toHaveTextContent(/does not admit or reject anyone by itself/);
  });

  it('files an appeal against the decision with a required reason', async () => {
    mockPost.mockResolvedValueOnce({
      data: { id: APPEAL_ID, application_id: APP_ID, decision_id: DECISION_ID, appeal_state: 'PENDING', resolution: null, resolved_at: null, created_at: '' },
    });
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'File appeal' }));
    expect(mockPost).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Grounds for appeal/), { target: { value: 'Sibling priority ignored' } });
    fireEvent.click(screen.getByRole('button', { name: 'File appeal' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(postCall(mockPost).path).toBe(`/admissions/decisions/${DECISION_ID}/appeals`);
    expect(await screen.findByText(/Appeal filed \(PENDING\). The decision is unchanged./)).toBeInTheDocument();
    expect(screen.getByLabelText(/Appeal ID/)).toHaveValue(APPEAL_ID);
  });

  it('shows the conflicted-reviewer error on resolution', async () => {
    mockPost.mockRejectedValueOnce(apiError(403, 'ADMISSIONS.APPEAL.REVIEWER_CONFLICTED'));
    show();
    fireEvent.change(await screen.findByLabelText(/Appeal ID/), { target: { value: APPEAL_ID } });
    fireEvent.click(screen.getByLabelText('Confirm the original decision'));
    fireEvent.change(screen.getByLabelText(/Reason for resolution/), { target: { value: 'Criteria applied' } });
    fireEvent.click(screen.getByRole('button', { name: 'Resolve appeal' }));
    expect(await screen.findByText(/You have a conflict with this appeal/)).toBeInTheDocument();
    const { path, body } = postCall(mockPost);
    expect(path).toBe(`/admissions/appeals/${APPEAL_ID}/resolution`);
    expect(body).toMatchObject({ resolution: 'CONFIRMED', reason: 'Criteria applied', organization_id: ORG });
    expect(body).not.toHaveProperty('appeal_id');
  });

  it('requires a resolution reason', async () => {
    show();
    fireEvent.change(await screen.findByLabelText(/Appeal ID/), { target: { value: APPEAL_ID } });
    fireEvent.click(screen.getByLabelText('Refer for a new, separate decision'));
    fireEvent.click(screen.getByRole('button', { name: 'Resolve appeal' }));
    expect(mockPost).not.toHaveBeenCalled();
  });
});
