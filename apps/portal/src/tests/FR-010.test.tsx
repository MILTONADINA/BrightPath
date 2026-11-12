/**
 * Feature 40 FR-010 (BP-UX-ERROR-RECOVERY-001): an unknown provider outcome on
 * admin finance screens offers "check status" by the original reference and
 * never a retry or charge-again.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn() } }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SelectTrigger: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SelectValue: ({ placeholder }: { placeholder?: string }) => <span>{placeholder}</span>,
  SelectContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

import { backendApi } from '@/lib/api/backendApi';
import { ProviderOutcomePanel } from '@/components/ux/ProviderOutcomePanel';
import {
  checkFinancePaymentStatus,
  isUnknownProviderStatus,
  mapPaymentStatusToReconcile,
  unknownOutcomeFromError,
} from '@/components/ux/ux-provider-outcome';
import { MatchPaymentDialog } from '@/pages/finance/MatchPaymentDialog';

const reconcileRequired = { response: { data: { error: { code: 'UX.OUTCOME.RECONCILE_REQUIRED', reference: 'PAY-77' } } } };
const CHARGE_AGAIN = /retry|try again|pay again|charge again|resend|send .*request/i;

describe('FR-010 unknown provider outcome', () => {
  it('classifies reconcile-required, CHECK_STATUS and unanswered requests as unknown; a plain refusal is not', () => {
    expect(unknownOutcomeFromError(reconcileRequired)).toEqual({ reference: 'PAY-77' });
    expect(unknownOutcomeFromError({ response: { data: { code: 'PAYMENT_GATEWAY_ERROR', next_action: 'CHECK_STATUS' } } }, 'p1')).toEqual({ reference: 'p1' });
    expect(unknownOutcomeFromError({ request: {}, code: 'ECONNABORTED' }, 'p2')).toEqual({ reference: 'p2' });
    expect(unknownOutcomeFromError({ response: { data: { code: 'PAYMENT_INVALID_AMOUNT', next_action: 'CORRECT_FIELDS' } } })).toBeNull();
    expect(isUnknownProviderStatus('TIMEOUT')).toBe(true);
    expect(isUnknownProviderStatus('pending')).toBe(false);
  });

  it('maps only proven statuses; pending and 404 stay unknown, never "not applied"', async () => {
    expect(mapPaymentStatusToReconcile({ status: 'completed' })).toBe('CONFIRMED');
    expect(mapPaymentStatusToReconcile({ status: 'failed' })).toBe('NOT_APPLIED');
    expect(mapPaymentStatusToReconcile({ status: 'pending' })).toBeNull();
    vi.mocked(backendApi.get).mockRejectedValueOnce(Object.assign(new Error('nf'), { isAxiosError: true, response: { status: 404 } }));
    await expect(checkFinancePaymentStatus('PAY-77')).resolves.toBe('STILL_UNKNOWN');
  });

  it('the panel offers check status by the original reference and no charge-again control', async () => {
    const user = userEvent.setup();
    const check = vi.fn().mockResolvedValue('STILL_UNKNOWN');
    render(<ProviderOutcomePanel reference="PAY-77" onCheckStatus={check} />);
    expect(screen.getByText('PAY-77')).toBeInTheDocument();
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['Check status']);
    await user.click(buttons[0]);
    expect(check).toHaveBeenCalledWith('PAY-77');
    expect(screen.queryByRole('button', { name: CHARGE_AGAIN })).toBeNull();
  });

  it('without a reference it still offers no retry', () => {
    render(<ProviderOutcomePanel reference={null} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByText(/Do not submit or pay again/)).toBeInTheDocument();
  });

  it('the match dialog withdraws "Confirm Match" when the match outcome is unknown', () => {
    render(
      <MatchPaymentDialog
        open
        onOpenChange={vi.fn()}
        selectedPayment={{ id: 'pay-1', receipt_number: 'R-1', amount: '1500.00', currency: 'KES' } as never}
        selectedInvoiceId="inv-1"
        setSelectedInvoiceId={vi.fn()}
        studentInvoices={[]}
        onMatch={vi.fn()}
        isPending={false}
        matchError={reconcileRequired}
      />,
    );
    expect(screen.queryByRole('button', { name: /Confirm Match/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Check status' })).toBeInTheDocument();
  });
});
