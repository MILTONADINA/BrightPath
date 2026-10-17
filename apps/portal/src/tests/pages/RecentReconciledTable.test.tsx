/**
 * Tests for RecentReconciledTable component
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import { RecentReconciledTable } from '@/pages/finance/RecentReconciledTable';

describe('RecentReconciledTable', () => {
  it('renders nothing when payments is empty', () => {
    const { container } = render(<RecentReconciledTable payments={[]} />);
    expect(container.innerHTML).toBe('');
  });

  it('renders nothing when payments is null-ish', () => {
    const { container } = render(<RecentReconciledTable payments={undefined as any} />);
    expect(container.innerHTML).toBe('');
  });

  it('renders heading when payments exist', () => {
    const payments = [
      {
        id: 'pay-1',
        receipt_number: 'REC-001',
        payment_reference: 'MPESA-ABC',
        amount: '5000.00',
        payment_date: '2024-03-15',
        students: {
          first_name: 'Jane',
          last_name: 'Doe',
          admission_number: 'ADM001',
        },
        invoices: { invoice_number: 'INV-001' },
      },
    ];
    render(<RecentReconciledTable payments={payments} />);
    expect(screen.getByText('Recently Reconciled')).toBeInTheDocument();
  });

  it('shows table headers', () => {
    const payments = [
      {
        id: 'pay-1',
        receipt_number: 'REC-001',
        payment_reference: 'MPESA-ABC',
        amount: '5000.00',
        payment_date: '2024-03-15',
        students: {
          first_name: 'Jane',
          last_name: 'Doe',
          admission_number: 'ADM001',
        },
        invoices: { invoice_number: 'INV-001' },
      },
    ];
    render(<RecentReconciledTable payments={payments} />);
    expect(screen.getByText('Payment Ref')).toBeInTheDocument();
    expect(screen.getByText('Student')).toBeInTheDocument();
    expect(screen.getByText('Invoice')).toBeInTheDocument();
    expect(screen.getByText('Amount')).toBeInTheDocument();
    expect(screen.getByText('M-Pesa Receipt')).toBeInTheDocument();
    expect(screen.getByText('Paid At')).toBeInTheDocument();
  });

  it('shows payment data in rows', () => {
    const payments = [
      {
        id: 'pay-1',
        receipt_number: 'REC-001',
        payment_reference: 'MPESA-ABC',
        amount: '5000.00',
        payment_date: '2024-03-15',
        students: {
          first_name: 'Jane',
          last_name: 'Doe',
          admission_number: 'ADM001',
        },
        invoices: { invoice_number: 'INV-001' },
      },
    ];
    render(<RecentReconciledTable payments={payments} />);
    expect(screen.getByText('REC-001')).toBeInTheDocument();
    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
    expect(screen.getByText('INV-001')).toBeInTheDocument();
    expect(screen.getByText('MPESA-ABC')).toBeInTheDocument();
    expect(screen.getByText('ADM001')).toBeInTheDocument();
  });

  it('shows N/A for missing data', () => {
    const payments = [
      {
        id: 'pay-2',
        amount: '0.00',
      },
    ];
    render(<RecentReconciledTable payments={payments} />);
    const naElements = screen.getAllByText('N/A');
    expect(naElements.length).toBeGreaterThanOrEqual(3);
  });
});
