/**
 * Tests for StudentFees page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'p1', tenant_id: 't1' },
  }),
}));

let mockStudentData: any = { id: 'stu-1' };
let mockStudentLoading = false;
let mockStudentError: any = null;
let mockInvoices: any[] | undefined = [];
let mockInvoicesLoading = false;
let mockInvoicesError: any = null;

vi.mock('@tanstack/react-query', () => ({
  useQuery: (opts: any) => {
    if (opts.queryKey[0] === 'student-profile') {
      return { data: mockStudentData, isLoading: mockStudentLoading, error: mockStudentError };
    }
    if (opts.queryKey[0] === 'student-invoices') {
      return { data: mockInvoices, isLoading: mockInvoicesLoading, error: mockInvoicesError };
    }
    return { data: null, isLoading: false, error: null };
  },
}));

vi.mock('@/lib/api/students', () => ({
  fetchStudentIdByProfile: vi.fn(),
  fetchStudentInvoices: vi.fn(),
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner">Loading...</div>,
}));

vi.mock('@/lib/formatters', () => ({
  formatCurrency: (v: number, c: string) => `${c} ${v.toLocaleString()}`,
}));

vi.mock('@/components/fees/MpesaPaymentDialog', () => ({
  MpesaPaymentDialog: () => null,
}));

import StudentFees from '@/pages/StudentFees';

describe('StudentFees page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStudentData = { id: 'stu-1' };
    mockStudentLoading = false;
    mockStudentError = null;
    mockInvoices = [];
    mockInvoicesLoading = false;
    mockInvoicesError = null;
  });

  it('renders without crash with data', () => {
    render(<StudentFees />);
    expect(screen.getByText('My Fees')).toBeInTheDocument();
  });

  it('shows page description', () => {
    render(<StudentFees />);
    expect(screen.getByText('View your fee statements and payments')).toBeInTheDocument();
  });

  it('shows loading spinner when student loading', () => {
    mockStudentLoading = true;
    render(<StudentFees />);
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
  });

  it('shows error message on student error', () => {
    mockStudentError = new Error('Profile not found');
    render(<StudentFees />);
    expect(screen.getByText(/Profile not found/)).toBeInTheDocument();
  });

  it('shows student not found when data is null', () => {
    mockStudentData = null;
    mockStudentError = null;
    render(<StudentFees />);
    expect(screen.getByText('Student profile not found')).toBeInTheDocument();
  });

  it('shows stat cards', () => {
    render(<StudentFees />);
    expect(screen.getByText('Total Paid')).toBeInTheDocument();
    expect(screen.getByText('Balance')).toBeInTheDocument();
    expect(screen.getByText('Total Invoices')).toBeInTheDocument();
  });

  it('shows Fee Statements card', () => {
    render(<StudentFees />);
    expect(screen.getByText('Fee Statements')).toBeInTheDocument();
    expect(screen.getByText('Your invoices and payment history')).toBeInTheDocument();
  });

  it('shows empty state when no invoices', () => {
    mockInvoices = [];
    render(<StudentFees />);
    expect(screen.getByText('No invoices found')).toBeInTheDocument();
  });
});
