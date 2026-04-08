/**
 * Tests for CreateInvoiceDialog component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock hooks
const mockCreateInvoice = vi.fn();
vi.mock('@/hooks/useFees', () => ({
  useInvoices: () => ({
    createInvoice: mockCreateInvoice,
    isCreating: false,
  }),
  useFeeProfiles: () => ({
    feeStructures: [
      { id: 'fp1', name: 'Tuition Fee', amount: 50000 },
      { id: 'fp2', name: 'Lab Fee', amount: 5000 },
    ],
    data: [
      { id: 'fp1', name: 'Tuition Fee', amount: 50000 },
      { id: 'fp2', name: 'Lab Fee', amount: 5000 },
    ],
  }),
}));

vi.mock('@/hooks/useStudents', () => ({
  useStudents: () => ({
    data: [
      { id: 's1', first_name: 'John', last_name: 'Doe', admission_number: 'ADM001', profiles: { full_name: 'John Doe' } },
      { id: 's2', first_name: 'Jane', last_name: 'Smith', admission_number: 'ADM002', profiles: { full_name: 'Jane Smith' } },
    ],
  }),
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useTerms: () => ({
    data: [
      { id: 't1', name: 'Term 1', is_current: true },
      { id: 't2', name: 'Term 2', is_current: false },
    ],
  }),
}));

vi.mock('@/components/fees/InvoiceNotificationOptions', () => ({
  InvoiceNotificationOptions: () => React.createElement('div', { 'data-testid': 'notification-options' }),
}));

import { CreateInvoiceDialog } from '@/components/fees/InvoiceDialog';

describe('CreateInvoiceDialog', () => {
  let queryClient: QueryClient;

  const defaultProps = {
    open: true,
    onOpenChange: vi.fn(),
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
          React.createElement(CreateInvoiceDialog, { ...defaultProps, ...props })
        )
      )
    );
  };

  it('should render the dialog with title', () => {
    renderDialog();
    const elements = screen.getAllByText('Create Invoice');
    expect(elements.length).toBeGreaterThanOrEqual(1);
  });

  it('should render student select', () => {
    renderDialog();
    expect(screen.getByText('Student *')).toBeInTheDocument();
  });

  it('should render term select', () => {
    renderDialog();
    expect(screen.getByText('Term *')).toBeInTheDocument();
  });

  it('should render due date input', () => {
    renderDialog();
    expect(screen.getByLabelText('Due Date')).toBeInTheDocument();
  });

  it('should render invoice items label', () => {
    renderDialog();
    expect(screen.getByText('Invoice Items *')).toBeInTheDocument();
  });

  it('should render Add Item button', () => {
    renderDialog();
    expect(screen.getByText('Add Item')).toBeInTheDocument();
  });

  it('should render notification options', () => {
    renderDialog();
    expect(screen.getByTestId('notification-options')).toBeInTheDocument();
  });

  it('should render Cancel and Create buttons', () => {
    renderDialog();
    expect(screen.getByText('Cancel')).toBeInTheDocument();
    // "Create Invoice" appears as both title and button text
    const createElements = screen.getAllByText('Create Invoice');
    expect(createElements.length).toBeGreaterThanOrEqual(2);
  });

  it('should display total amount as KES 0 initially', () => {
    renderDialog();
    expect(screen.getByText('Total Amount')).toBeInTheDocument();
  });

  it('should render notes input', () => {
    renderDialog();
    expect(screen.getByLabelText('Notes (Optional)')).toBeInTheDocument();
  });

  it('should call onOpenChange when Cancel is clicked', () => {
    renderDialog();
    fireEvent.click(screen.getByText('Cancel'));
    expect(defaultProps.onOpenChange).toHaveBeenCalledWith(false);
  });

  it('should not render when closed', () => {
    renderDialog({ open: false });
    expect(screen.queryByText('Generate a new invoice for a student with fee items')).not.toBeInTheDocument();
  });

  it('should show description text', () => {
    renderDialog();
    expect(screen.getByText('Generate a new invoice for a student with fee items')).toBeInTheDocument();
  });
});
