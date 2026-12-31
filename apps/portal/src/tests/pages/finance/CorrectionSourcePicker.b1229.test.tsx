/** b1229 AC-8: the payment being corrected is chosen from the recorded payments, never typed. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import CorrectionsPage from '@/pages/finance/adjustments/CorrectionsPage';
import { IDS, report, settlement } from '@/tests/features/feature-18/fr-007-fixtures';

const api = vi.hoisted(() => ({ getSettlement: vi.fn(), getLedgerReport: vi.fn() }));
vi.mock('@/lib/api/financial/finance-adjustments/client', () => api);

const listed = report({
  rows: [{ ...report().rows[0], settlement_id: IDS.settlement, reference: 'RCPT-7' }],
  next_cursor: null,
});

function mount() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <CorrectionsPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('b1229 correction source picker', () => {
  beforeEach(() => {
    api.getSettlement.mockReset().mockResolvedValue({ ok: true, value: settlement });
    api.getLedgerReport.mockReset().mockResolvedValue({ ok: true, value: listed });
  });

  it('loads the source chosen from the recorded payments', async () => {
    mount();
    await screen.findByRole('option', { name: /RCPT-7/ });
    fireEvent.change(screen.getByLabelText(/^Payment to correct/), {
      target: { value: IDS.settlement },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Load source' }));
    await waitFor(() => expect(api.getSettlement).toHaveBeenCalledWith(IDS.settlement));
    expect(screen.queryByLabelText(/^Source settlement ID/)).not.toBeInTheDocument();
  });

  it('asks for a choice and sends nothing when none is made', async () => {
    mount();
    await screen.findByRole('option', { name: /RCPT-7/ });
    fireEvent.click(screen.getByRole('button', { name: 'Load source' }));
    expect(await screen.findByText('Choose the payment to correct.')).toBeInTheDocument();
    expect(api.getSettlement).not.toHaveBeenCalled();
  });
});
