import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as client from '@/lib/api/financial/finance-adjustments/client';
import CorrectionsPage from '@/pages/finance/adjustments/CorrectionsPage';
import { correction, failure, settlement } from '@/tests/features/feature-18/fr-007-fixtures';
import {
  ELSEWHERE_TEXT,
  LEAVE_PROBE_NAME,
  renderWithLeaveProbe,
} from '@/tests/components/unsaved-input/guarded-screen-harness';
import { WithQueries, chooseSource, listedSources } from '@/tests/support/correction-source';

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

/** Loads the source settlement, then types a correction; leaves the form unsent. */
async function typeCorrection(user: ReturnType<typeof userEvent.setup>) {
  api.getSettlement.mockResolvedValue({ ok: true, value: settlement });
  await chooseSource();
  await user.click(screen.getByRole('button', { name: 'Load source' }));
  await screen.findByText('Step 2: Prepare the correction');
  await user.selectOptions(screen.getByLabelText(/^Kind of correction/), 'refund');
  await user.type(screen.getByLabelText(/^Amount \(KES\)/), '200');
  await user.type(screen.getByLabelText(/^Base version/), '0');
  await user.type(screen.getByLabelText(/^Reason/), 'Overpaid term fee');
}

describe('G5.8 unsaved input: financial corrections', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getLedgerReport.mockResolvedValue({ ok: true, value: listedSources() });
  });

  it('warns on in-app navigation with typed input, and Stay keeps the correction', async () => {
    const user = userEvent.setup();
    renderWithLeaveProbe(
      <WithQueries>
        <CorrectionsPage />
      </WithQueries>
    );
    await typeCorrection(user);

    await user.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByLabelText(/^Reason/)).toHaveValue('Overpaid term fee');
    expect(screen.queryByText(ELSEWHERE_TEXT)).toBeNull();
  });

  it('Leave discards the typed correction and navigates away', async () => {
    const user = userEvent.setup();
    renderWithLeaveProbe(
      <WithQueries>
        <CorrectionsPage />
      </WithQueries>
    );
    await typeCorrection(user);

    await user.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    await user.click(await screen.findByRole('button', { name: 'Leave and discard' }));

    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
  });

  it('a refused prepare keeps every typed field and shows the refusal; leaving still warns', async () => {
    api.prepareCorrection.mockResolvedValue({
      ok: false,
      failure: failure('denied', 'FINANCE.CAPABILITY.DENIED'),
    });
    const user = userEvent.setup();
    renderWithLeaveProbe(
      <WithQueries>
        <CorrectionsPage />
      </WithQueries>
    );
    await typeCorrection(user);
    await user.type(screen.getByLabelText(/^Evidence reference/), 'FORM-7');
    await user.click(screen.getByRole('button', { name: 'Send for approval' }));

    expect(await screen.findByText('Not available to you')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Reason/)).toHaveValue('Overpaid term fee');
    expect(screen.getByLabelText(/^Amount \(KES\)/)).toHaveValue('200');

    await user.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('a prepared correction does not warn when leaving', async () => {
    api.prepareCorrection.mockResolvedValue({ ok: true, value: correction('pending') });
    const user = userEvent.setup();
    renderWithLeaveProbe(
      <WithQueries>
        <CorrectionsPage />
      </WithQueries>
    );
    await typeCorrection(user);
    await user.type(screen.getByLabelText(/^Evidence reference/), 'FORM-7');
    await user.click(screen.getByRole('button', { name: 'Send for approval' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Send for approval' })).toBeNull()
    );

    await user.click(screen.getByRole('link', { name: LEAVE_PROBE_NAME }));
    expect(await screen.findByText(ELSEWHERE_TEXT)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
