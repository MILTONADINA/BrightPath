/**
 * Tests for BulkInvoiceDialog component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock hooks
const mockMutateAsync = vi.fn();
vi.mock('@/hooks/useBulkOperations', async () => {
  const ReactActual = await vi.importActual<typeof import('react')>('react');
  return {
    useBulkGenerateInvoices: () => {
      const [data, setData] = ReactActual.useState<any>();
      return {
        mutateAsync: async (...args: unknown[]) => {
          const result = await mockMutateAsync(...args);
          setData(result);
          return result;
        },
        data,
        isPending: false,
        reset: vi.fn(),
      };
    },
  };
});

vi.mock('@/hooks/useAcademicData', () => ({
  useTerms: () => ({
    data: [
      { id: 't1', name: 'Term 1 2026', is_current: true, academic_year_id: 'ay1' },
      { id: 't2', name: 'Term 2 2026', is_current: false, academic_year_id: 'ay1' },
    ],
  }),
}));

vi.mock('@/hooks/useFees', () => ({
  useFeeStats: () => ({ data: { currency: 'NGN' } }),
  useFeeProfiles: () => ({
    data: [
      { id: 'fp1', name: 'Tuition', amount: 50000, description: 'Annual tuition' },
      { id: 'fp2', name: 'Activity Fee', amount: 5000, description: 'Sports and clubs' },
    ],
  }),
}));

import { BulkInvoiceDialog } from '@/components/fees/BulkInvoiceDialog';

describe('BulkInvoiceDialog', () => {
  let queryClient: QueryClient;

  const students = [
    { id: 's1', first_name: 'John', last_name: 'Doe', admission_number: 'ADM001', profiles: { full_name: 'John Doe' } },
    { id: 's2', first_name: 'Jane', last_name: 'Smith', admission_number: 'ADM002', profiles: { full_name: 'Jane Smith' } },
    { id: 's3', first_name: 'Bob', last_name: 'Brown', admission_number: 'ADM003', profiles: { full_name: 'Bob Brown' } },
  ] as any;

  const defaultProps = {
    open: true,
    onOpenChange: vi.fn(),
    students,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderDialog = (props = {}) => {
    return render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(BulkInvoiceDialog, { ...defaultProps, ...props })
        )
      )
    );
  };

  it('should render the dialog with title', () => {
    renderDialog();
    expect(screen.getByText('Bulk Generate Invoices')).toBeInTheDocument();
  });

  it('should display student list', () => {
    renderDialog();
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Jane Smith')).toBeInTheDocument();
    expect(screen.getByText('Bob Brown')).toBeInTheDocument();
  });

  it('should display admission numbers', () => {
    renderDialog();
    expect(screen.getByText('ADM001')).toBeInTheDocument();
    expect(screen.getByText('ADM002')).toBeInTheDocument();
  });

  it('should render Select All / Deselect All button for students', () => {
    renderDialog();
    const selectButtons = screen.getAllByText('Select All');
    expect(selectButtons.length).toBeGreaterThanOrEqual(1);
  });

  it('should render Cancel button', () => {
    renderDialog();
    expect(screen.getByText('Cancel')).toBeInTheDocument();
  });

  it('should call onOpenChange when Cancel is clicked', () => {
    renderDialog();
    fireEvent.click(screen.getByText('Cancel'));
    expect(defaultProps.onOpenChange).toHaveBeenCalledWith(false);
  });

  it('should render fee profile items', () => {
    renderDialog();
    expect(screen.getByText('Tuition')).toBeInTheDocument();
    expect(screen.getByText('Activity Fee')).toBeInTheDocument();
    expect(screen.getByText('₦ 50,000')).toBeInTheDocument();
  });

  it('should display term selector', () => {
    renderDialog();
    expect(screen.getByText('Term')).toBeInTheDocument();
  });

  it('should display due date input', () => {
    renderDialog();
    expect(screen.getByText('Due Date')).toBeInTheDocument();
  });

  it('should show Generate button disabled initially (no selections)', () => {
    renderDialog();
    const generateButton = screen.getByText('Generate 0 Invoices');
    expect(generateButton.closest('button')).toBeDisabled();
  });

  it('should show total per invoice section', () => {
    renderDialog();
    expect(screen.getByText('Total per Invoice:')).toBeInTheDocument();
  });

  it('labels both the selected-fee total and bulk equation in the tenant currency', () => {
    renderDialog();
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    fireEvent.click(checkboxes[1]);
    fireEvent.click(checkboxes[3]);
    fireEvent.click(checkboxes[4]);
    expect(screen.getByText('₦ 55,000')).toBeInTheDocument();
    expect(screen.getByText(/2 students × ₦ 55,000 = ₦ 110,000/)).toBeInTheDocument();
  });

  it('should not render when closed', () => {
    renderDialog({ open: false });
    expect(screen.queryByText('Bulk Generate Invoices')).not.toBeInTheDocument();
  });

  it('should show fee profile descriptions', () => {
    renderDialog();
    expect(screen.getByText('Annual tuition')).toBeInTheDocument();
    expect(screen.getByText('Sports and clubs')).toBeInTheDocument();
  });

  it('submits a body matching BulkInvoiceDto (academicYearId + feeStructureIds, no feeProfileIds)', async () => {
    mockMutateAsync.mockResolvedValueOnce({
      created: 1,
      success: 1,
      failed: 0,
      outcomes: [{ requestedId: 's1', status: 'succeeded' }],
    });
    renderDialog();

    // Select the first student and the first fee profile via their checkboxes.
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]); // first student
    // Fee-profile checkboxes follow the student checkboxes (3 students here).
    fireEvent.click(checkboxes[3]); // first fee profile

    // Pick the term — academicYearId is derived from the term's academic_year_id.
    fireEvent.mouseDown(screen.getByText('Select term'));
    fireEvent.click(await screen.findByText(/Term 1 2026/));

    // Fill the due date.
    const dueDate = document.querySelector('input[type="date"]') as HTMLInputElement;
    fireEvent.change(dueDate, { target: { value: '2026-09-01' } });

    fireEvent.click(screen.getByText(/Generate 1 Invoices/));

    await vi.waitFor(() =>
      expect(mockMutateAsync).toHaveBeenCalledWith({
        studentIds: ['s1'],
        academicYearId: 'ay1',
        termId: 't1',
        feeStructureIds: ['fp1'],
        dueDate: '2026-09-01',
      }),
    );
  });

  it('keeps the failed student selected and the dialog open after partial invoice generation', async () => {
    mockMutateAsync.mockResolvedValueOnce({
      created: 1,
      success: 1,
      failed: 1,
      outcomes: [
        { requestedId: 's1', status: 'succeeded' },
        { requestedId: 's2', status: 'failed', reason: 'No fee profile' },
      ],
    });
    const onOpenChange = vi.fn();
    renderDialog({ onOpenChange });

    const checkboxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    fireEvent.click(checkboxes[0]);
    fireEvent.click(checkboxes[1]);
    fireEvent.click(checkboxes[3]);
    fireEvent.mouseDown(screen.getByText('Select term'));
    fireEvent.click(await screen.findByText(/Term 1 2026/));
    const dueDate = document.querySelector('input[type="date"]') as HTMLInputElement;
    fireEvent.change(dueDate, { target: { value: '2026-09-01' } });
    fireEvent.click(screen.getByText('Generate 2 Invoices'));

    await vi.waitFor(() => expect(screen.getByText('Partial completion')).toBeInTheDocument());
    expect(screen.getByText(/Jane Smith: No fee profile/)).toBeInTheDocument();
    expect(screen.getByText('Generate 1 Invoices')).toBeInTheDocument();
    expect(checkboxes[0]).not.toBeChecked();
    expect(checkboxes[1]).toBeChecked();
    expect(onOpenChange).not.toHaveBeenCalledWith(false);
  });
});
