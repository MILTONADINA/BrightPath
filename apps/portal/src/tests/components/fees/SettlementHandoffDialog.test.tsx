/**
 * INV-CONTRACT-032 B4 / V1 row 38: invoice payment dialogs hand off to the
 * settlement screen and never post to the refused POST /finance/payments.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const nav = vi.hoisted(() => ({ navigate: vi.fn() }));
const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('react-router-dom', async () => ({
  ...(await vi.importActual<typeof import('react-router-dom')>('react-router-dom')),
  useNavigate: () => nav.navigate,
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: api.post, get: vi.fn() } }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { post: api.post, get: vi.fn() } }));

import { ManualPaymentDialog } from '@/components/fees/ManualPaymentDialog';
import { RecordPaymentDialog } from '@/components/fees/RecordPaymentDialog';
import { SETTLEMENT_ENTRY_PATH } from '@/components/fees/SettlementHandoffDialog';
import type { Invoice } from '@/types/common';

describe('payment dialogs hand off to the V1 settlement screen', () => {
  beforeEach(() => { nav.navigate.mockReset(); api.post.mockReset(); });

  it('ManualPaymentDialog navigates to the settlement entry and posts nothing', () => {
    const onOpenChange = vi.fn();
    render(<MemoryRouter><ManualPaymentDialog open onOpenChange={onOpenChange} invoiceId="i1" invoiceNumber="INV-7" outstandingAmount="10.00" /></MemoryRouter>);
    expect(screen.getByText(/INV-7/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Record settlement' }));
    expect(nav.navigate).toHaveBeenCalledWith(SETTLEMENT_ENTRY_PATH);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(api.post).not.toHaveBeenCalled();
  });

  it('RecordPaymentDialog navigates to the settlement entry and posts nothing', () => {
    render(<MemoryRouter><RecordPaymentDialog open onOpenChange={vi.fn()} invoice={{ id: 'i1', invoice_number: 'INV-8' } as Invoice} balance="5.00" /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Record settlement' }));
    expect(nav.navigate).toHaveBeenCalledWith('/finance/adjustments/settlements/new');
    expect(api.post).not.toHaveBeenCalled();
  });
});
