import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import CorrectionsPage from '@/pages/finance/adjustments/CorrectionsPage';
import CorrectionApprovalsPage from '@/pages/finance/adjustments/CorrectionApprovalsPage';
import { IDS, correction, failure, settlement, money } from '@/tests/features/feature-18/fr-007-fixtures';
import { leaveEditor, mountGuarded, unloadPrevented } from './guard-test-helper';
import { WithQueries, chooseSource, listedSources, sourceField } from '@/tests/support/correction-source';
const api = vi.hoisted(() => ({ getSettlement: vi.fn(), prepareCorrection: vi.fn(), decideCorrection: vi.fn(), listCorrections: vi.fn(), getCorrection: vi.fn(), getLedgerReport: vi.fn() }));
vi.mock('@/lib/api/financial/finance-adjustments/client', () => api);
const detail = {
  ...correction('pending_approval'), reason: 'Test reason', evidence_ref: 'evidence-1', destination_ref: null,
  created_at: '2026-01-01T00:00:00Z', decided_at: null, decision_note: null,
  source_remaining: money('KES', '150000', 2), source_version: 0, caller_is_preparer: false,
};
beforeEach(() => {
  for (const mock of Object.values(api)) mock.mockReset();
  api.getSettlement.mockResolvedValue({ ok: true, value: settlement });
  api.getLedgerReport.mockResolvedValue({ ok: true, value: listedSources() });
  api.prepareCorrection.mockResolvedValue({ ok: true, value: correction('pending_approval') });
  api.decideCorrection.mockResolvedValueOnce({ ok: false, failure: failure('error', 'INTERNAL') })
    .mockResolvedValueOnce({ ok: true, value: correction('approved') });
  api.listCorrections.mockResolvedValue({ ok: true, value: { items: [{ ...detail }], next_cursor: null, completeness: 'COMPLETE' } });
  api.getCorrection.mockResolvedValueOnce({ ok: true, value: detail }).mockResolvedValueOnce({ ok: true, value: { ...detail, ...correction('approved') } });
});
async function stay() {
  leaveEditor(); fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Stay on this page' })).not.toBeInTheDocument());
}
it('source lookup refusal preserves ID and intercepts leave; matching server receipt releases', async () => {
  api.getSettlement.mockReset().mockResolvedValueOnce({ ok: false, failure: failure('error', 'INTERNAL') }).mockResolvedValueOnce({ ok: true, value: settlement });
  mountGuarded(<WithQueries><CorrectionsPage /></WithQueries>);
  await chooseSource();
  expect(unloadPrevented()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Load source' }));
  await screen.findByText('Request ID: req-fr007-1');
  await stay();
  expect(sourceField()).toHaveValue(IDS.settlement);
  expect(unloadPrevented()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Load source' }));
  await screen.findByRole('form', { name: 'Prepare correction' });
  expect(api.getSettlement).toHaveBeenLastCalledWith(IDS.settlement);
  await waitFor(() => expect(unloadPrevented()).toBe(false));
});
for (const family of ['preparer decision', 'approvals decision']) {
  it(`${family}: refusal retains note, leave is intercepted, successful decision unmounts and releases`, async () => {
    mountGuarded(family === 'preparer decision' ? <WithQueries><CorrectionsPage /></WithQueries> : <CorrectionApprovalsPage />);
    if (family === 'preparer decision') {
      await chooseSource();
      fireEvent.click(screen.getByRole('button', { name: 'Load source' }));
      const kind = await screen.findByLabelText(/^Kind of correction/);
      fireEvent.change(kind, { target: { value: 'refund' } });
      for (const [label, value] of [['Amount (KES)', '200'], ['Base version', '0'], ['Reason', 'Test reason'], ['Evidence reference', 'evidence-1']]) {
        fireEvent.change(screen.getByLabelText(new RegExp(`^${label.replace(/[()]/g, '\\$&')}`)), { target: { value } });
      }
      fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }));
    } else fireEvent.click(await screen.findByRole('button', { name: 'Open refund correction of KES 200.00' }));
    fireEvent.click(await screen.findByRole('radio', { name: 'Approve' }));
    fireEvent.change(screen.getByLabelText('Note (optional)'), { target: { value: 'Keep this note' } });
    expect(unloadPrevented()).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Submit decision' }));
    await screen.findByText('Request ID: req-fr007-1');
    await stay();
    expect(screen.getByLabelText('Note (optional)')).toHaveValue('Keep this note');
    expect(screen.getByRole('radio', { name: 'Approve' })).toBeChecked();
    expect(unloadPrevented()).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Submit decision' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Submit decision' })).not.toBeInTheDocument());
    expect(api.decideCorrection.mock.calls[1]).toEqual(api.decideCorrection.mock.calls[0]);
    await waitFor(() => expect(unloadPrevented()).toBe(false));
    leaveEditor(); expect(await screen.findByText('Destination')).toBeInTheDocument();
  });
}
