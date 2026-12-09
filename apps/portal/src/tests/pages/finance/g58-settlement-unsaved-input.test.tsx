import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as client from '@/lib/api/financial/finance-adjustments/client';
import RecordSettlementPage from '@/pages/finance/adjustments/RecordSettlementPage';
import { IDS, failure, settlement } from '@/tests/features/feature-18/fr-007-fixtures';
import {
  ELSEWHERE_TEXT,
  LEAVE_PROBE_NAME,
  renderWithLeaveProbe,
} from '@/tests/components/unsaved-input/guarded-screen-harness';

vi.mock('@/lib/api/financial/finance-adjustments/client', () => ({
  recordManualSettlement: vi.fn(),
  getSettlement: vi.fn(),
  prepareCorrection: vi.fn(),
  decideCorrection: vi.fn(),
  getLedgerReport: vi.fn(),
  generateExport: vi.fn(),
  getExportSnapshot: vi.fn(),
  revokeExport: vi.fn(),
}));

const api = vi.mocked(client);

async function fillSettlement(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(screen.getByLabelText(/^Method/), 'cash');
  await user.type(screen.getByLabelText(/^Cash receipt number/), 'RCPT-0042');
  await user.type(screen.getByLabelText(/^Date received/), '2026-11-10');
  await user.selectOptions(screen.getByLabelText(/^Currency/), 'KES');
  await user.type(screen.getByLabelText(/^Amount received/), '1500');
  await user.type(screen.getByLabelText(/^Payer ID/), IDS.payer);
  await user.type(screen.getByLabelText(/^Learner ID/), IDS.student);
  await user.type(screen.getByLabelText(/^Custody evidence reference/), 'CASHBOOK-12');
  await user.type(screen.getByLabelText(/^Custody holder ID/), IDS.holder);
}

describe('G5.8 unsaved input: manual settlement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('warns on in-app navigation with typed input, and Stay keeps every field', async () => {
    const user = userEvent.setup();
    renderWithLeaveProbe(<RecordSettlementPage />);
    await fillSettlement(user);

    await user.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Stay on this page' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByLabelText(/^Cash receipt number/)).toHaveValue('RCPT-0042');
    expect(screen.queryByText(ELSEWHERE_TEXT)).toBeNull();
  });

  it('Leave discards the typed input and navigates away', async () => {
    const user = userEvent.setup();
    renderWithLeaveProbe(<RecordSettlementPage />);
    await fillSettlement(user);

    await user.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    await user.click(await screen.findByRole('button', { name: 'Leave and discard' }));

    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
  });

  it('a refused save keeps every typed field and shows the refusal; leaving still warns', async () => {
    api.recordManualSettlement.mockResolvedValue({
      ok: false,
      failure: failure('conflict', 'FINANCE.REFERENCE.CONFLICT'),
    });
    const user = userEvent.setup();
    renderWithLeaveProbe(<RecordSettlementPage />);
    await fillSettlement(user);
    await user.click(screen.getByRole('button', { name: 'Check details' }));
    await user.click(screen.getByRole('button', { name: 'Record settlement' }));

    expect(await screen.findByText('This reference is already recorded')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(screen.getByRole('button', { name: 'Back to edit' }));
    expect(screen.getByLabelText(/^Cash receipt number/)).toHaveValue('RCPT-0042');
  });

  it('a saved settlement does not warn when leaving', async () => {
    api.recordManualSettlement.mockResolvedValue({ ok: true, value: settlement });
    const user = userEvent.setup();
    renderWithLeaveProbe(<RecordSettlementPage />);
    await fillSettlement(user);
    await user.click(screen.getByRole('button', { name: 'Check details' }));
    await user.click(screen.getByRole('button', { name: 'Record settlement' }));
    expect(
      await screen.findByRole('button', { name: 'Record another settlement' })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
