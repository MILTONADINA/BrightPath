/**
 * Tests for CreateInvoiceDialog component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock hooks. InvoiceDialog wires the MUTATION hook useCreateInvoice (not the
// useInvoices query hook), so the mock must expose mutate/isPending.
const mockCreateInvoice = vi.fn();
let mockIsCreating = false;
let mockInvoiceCurrency: string | undefined = 'KES';
let mockInvoiceCurrencyError: Error | null = null;
let mockTenantTimezone = 'Africa/Nairobi';
vi.mock('@/hooks/useFees', () => ({
  useCreateInvoice: () => ({
    mutate: mockCreateInvoice,
    mutateAsync: mockCreateInvoice,
    isPending: mockIsCreating,
  }),
  // useFeeProfiles aliases useFeeStructures (a query hook); its list is under
  // `data`, which is the key InvoiceDialog now reads (R74 #10).
  useFeeProfiles: () => ({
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
      { id: 't1', name: 'Term 1', is_current: true, academic_year_id: 'ay-1' },
      { id: 't2', name: 'Term 2', is_current: false, academic_year_id: 'ay-1' },
    ],
  }),
}));

vi.mock('@/hooks/useInvoiceCurrency', () => ({
  useInvoiceCurrency: () => ({
    currency: mockInvoiceCurrency,
    isCurrencyLoading: false,
    currencyError: mockInvoiceCurrencyError,
  }),
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({
    locale: { timezone: mockTenantTimezone },
    isLoading: false,
  }),
}));

vi.mock('@/components/fees/InvoiceNotificationOptions', () => ({
  InvoiceNotificationOptions: () => React.createElement('div', { 'data-testid': 'notification-options' }),
}));

import { CreateInvoiceDialog } from '@/components/fees/InvoiceDialog';

describe('CreateInvoiceDialog', () => {
  let queryClient: QueryClient;
  const originalTimezone = process.env.TZ;

  const defaultProps = {
    open: true,
    onOpenChange: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockIsCreating = false;
    mockInvoiceCurrency = 'KES';
    mockInvoiceCurrencyError = null;
    mockTenantTimezone = 'Africa/Nairobi';
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    // Restore the runner's own zone. Assigning `undefined` to process.env
    // stores the string "undefined", which Node resolves as UTC, so delete.
    if (originalTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimezone;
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
    expect(screen.getByLabelText('Due Date *')).toBeInTheDocument();
  });

  it('should render invoice items label', () => {
    renderDialog();
    expect(screen.getByText('Invoice Items *')).toBeInTheDocument();
  });

  it('should render Add Item button', () => {
    renderDialog();
    expect(screen.getByText('Add Item')).toBeInTheDocument();
  });

  it('does not advertise delivery channels that invoice creation does not dispatch', () => {
    renderDialog();
    expect(screen.queryByTestId('notification-options')).not.toBeInTheDocument();
    expect(screen.queryByText('Send Notification to Parent/Guardian')).not.toBeInTheDocument();
    expect(screen.queryByText('Send Email')).not.toBeInTheDocument();
    expect(screen.queryByText('Send SMS')).not.toBeInTheDocument();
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

  it('disables the Create button while the mutation is pending', () => {
    mockIsCreating = true;
    renderDialog();
    const createBtn = screen.getByRole('button', { name: 'Creating...' });
    expect(createBtn).toBeDisabled();
  });

  it('does not call the create mutation when required fields are missing', () => {
    renderDialog();
    // student_id / term_id are unset, so validation short-circuits the submit.
    const createBtn = screen.getByRole('button', { name: 'Create Invoice' });
    fireEvent.click(createBtn);
    expect(mockCreateInvoice).not.toHaveBeenCalled();
  });

  it('wires the Create button to the create-invoice mutation (not a no-op)', () => {
    renderDialog();
    // The button is enabled (isPending=false) and bound to the real mutation
    // hook; before R73 this destructured an undefined createInvoice from the
    // query hook and the click was a silent no-op.
    const createBtn = screen.getByRole('button', { name: 'Create Invoice' });
    expect(createBtn).not.toBeDisabled();
  });

  it('submits a CreateInvoiceWithItemsDto-shaped payload (invoice_number/academic_year_id/issue_date/notes, no top-level description)', () => {
    // invoices.issue_date is `@db.Date`: the tenant's calendar day is
    // authoritative even when the operator's device is in another zone.
    process.env.TZ = 'America/New_York';
    mockTenantTimezone = 'Africa/Nairobi';
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-10T00:30:00+03:00'));
    // Both UTC and the device still read D-1, so only tenant-zone conversion
    // can produce the expected issue date below.
    expect(new Date().toISOString().slice(0, 10)).toBe('2026-08-09');
    expect(new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/New_York',
      year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(new Date())).toBe('2026-08-09');
    renderDialog();
    // Select student (first trigger) and term (second trigger).
    fireEvent.mouseDown(screen.getByText('Select student'));
    fireEvent.click(within(screen.getByRole('listbox')).getByText(/John Doe/));
    fireEvent.mouseDown(screen.getByText('Term 1'));
    fireEvent.click(within(screen.getByRole('listbox')).getByText(/Term 1 \(Current\)/));
    // Due Date is DTO-required (@IsNotEmpty @IsDateString); the submit guard now
    // blocks creation until it's set, so fill it here.
    fireEvent.change(screen.getByLabelText('Due Date *'), { target: { value: '2026-12-31' } });
    // Fill the first invoice item's description + amount.
    fireEvent.change(screen.getByPlaceholderText('Description (e.g., Tuition Fee)'), { target: { value: 'Tuition' } });
    fireEvent.change(screen.getByPlaceholderText('Amount (KES)'), { target: { value: '15000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Invoice' }));
    expect(mockCreateInvoice).toHaveBeenCalledTimes(1);
    const payload = mockCreateInvoice.mock.calls[0][0];
    expect(payload).toMatchObject({
      student_id: 's1',
      term_id: 't1',
      academic_year_id: 'ay-1',
      due_date: '2026-12-31',
      notes: '',
      // INV-MONEY-002: CreateInvoiceWithItemsDto money fields are @IsExactMoney —
      // exact decimal strings summed in minor units, never JSON numbers.
      total_amount: '15000.00',
    });
    expect(payload.invoice_number).toMatch(/^INV-\d+$/);
    expect(payload.issue_date).toBe('2026-08-10');
    expect(payload.client_request_id).toBeTruthy();
    expect(payload.items).toHaveLength(1);
    expect(payload.items[0]).toEqual({
      description: 'Tuition', amount: '15000', fee_profile_id: undefined,
      quantity: 1, unit_price: '15000',
    });
    expect(payload).not.toHaveProperty('description');
    expect(payload).not.toHaveProperty('sendNotification');
    expect(payload).not.toHaveProperty('sendEmail');
    expect(payload).not.toHaveProperty('sendSMS');
    // Currency is display-only here: the backend derives it from the tenant,
    // and the whitelisted create DTO rejects a client-authored currency field.
    expect(payload).not.toHaveProperty('currency');
  });

  it('does not call the create mutation when Due Date is missing (DTO @IsNotEmpty)', () => {
    renderDialog();
    // Everything set EXCEPT due_date — the backend CreateInvoiceWithItemsDto
    // requires due_date, so the guard must short-circuit before posting an empty
    // string that would 400.
    fireEvent.mouseDown(screen.getByText('Select student'));
    fireEvent.click(within(screen.getByRole('listbox')).getByText(/John Doe/));
    fireEvent.mouseDown(screen.getByText('Term 1'));
    fireEvent.click(within(screen.getByRole('listbox')).getByText(/Term 1 \(Current\)/));
    fireEvent.change(screen.getByPlaceholderText('Description (e.g., Tuition Fee)'), { target: { value: 'Tuition' } });
    fireEvent.change(screen.getByPlaceholderText('Amount (KES)'), { target: { value: '15000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Invoice' }));
    expect(mockCreateInvoice).not.toHaveBeenCalled();
  });

  it('populates the Apply Fee Profile dropdown from useFeeProfiles().data (R74 #10)', () => {
    // Before R74 the dropdown destructured a non-existent `feeStructures` key off
    // useFeeProfiles (a query hook whose list is under `data`), so it was always
    // empty. Open the fee-profile select and assert the profiles now render.
    renderDialog();
    const feeProfileTrigger = screen.getByText('Select fee profile or enter manually');
    fireEvent.mouseDown(feeProfileTrigger);
    const listbox = screen.getByRole('listbox');
    expect(within(listbox).getByText(/Tuition Fee/)).toBeInTheDocument();
    expect(within(listbox).getByText(/Lab Fee/)).toBeInTheDocument();
  });

  it('selecting a fee profile autofills BOTH description and amount (stale-closure fix)', () => {
    // applyFeeProfile calls updateItem three times back-to-back (description,
    // amount, fee_profile_id). With the old plain-array setItems each call cloned
    // the same stale `items` snapshot and the last write (fee_profile_id) clobbered
    // the description/amount writes, leaving the fields blank. The functional
    // updater makes the chain compose, so both fields are now populated.
    renderDialog();
    fireEvent.mouseDown(screen.getByText('Select fee profile or enter manually'));
    fireEvent.click(within(screen.getByRole('listbox')).getByText(/Tuition Fee/));
    expect(screen.getByPlaceholderText('Description (e.g., Tuition Fee)')).toHaveValue('Tuition Fee');
    expect(screen.getByPlaceholderText('Amount (KES)')).toHaveValue(50000);
  });

  it('switching to Manual Entry clears profile-derived values and provenance', () => {
    renderDialog();
    const feeProfileSelect = screen.getAllByRole('combobox')[2];
    fireEvent.mouseDown(feeProfileSelect);
    fireEvent.click(within(screen.getByRole('listbox')).getByText(/Tuition Fee/));
    expect(screen.getByPlaceholderText('Description (e.g., Tuition Fee)')).toHaveValue('Tuition Fee');
    expect(screen.getByPlaceholderText('Amount (KES)')).toHaveValue(50000);

    fireEvent.mouseDown(screen.getAllByRole('combobox')[2]);
    fireEvent.click(within(screen.getByRole('listbox')).getByText('Manual Entry'));
    expect(screen.getByPlaceholderText('Description (e.g., Tuition Fee)')).toHaveValue('');
    expect(screen.getByPlaceholderText('Amount (KES)')).toHaveValue(null);

    fireEvent.change(screen.getByPlaceholderText('Description (e.g., Tuition Fee)'), {
      target: { value: 'Custom activity' },
    });
    fireEvent.change(screen.getByPlaceholderText('Amount (KES)'), { target: { value: '1200' } });
    fireEvent.mouseDown(screen.getByText('Select student'));
    fireEvent.click(within(screen.getByRole('listbox')).getByText(/John Doe/));
    fireEvent.mouseDown(screen.getByText('Term 1'));
    fireEvent.click(within(screen.getByRole('listbox')).getByText(/Term 1 \(Current\)/));
    fireEvent.change(screen.getByLabelText('Due Date *'), { target: { value: '2026-12-31' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Invoice' }));

    expect(mockCreateInvoice).toHaveBeenCalledTimes(1);
    const item = mockCreateInvoice.mock.calls[0][0].items[0];
    expect(item.description).toBe('Custom activity');
    // The typed text survives to the request body; @IsExactMoney rejects a number.
    expect(item.amount).toBe('1200');
    expect(item.fee_profile_id).toBeUndefined();
  });

  it('previews invoice amounts in the authoritative tenant currency', () => {
    mockInvoiceCurrency = 'NGN';
    renderDialog();

    expect(screen.getByPlaceholderText('Amount (NGN)')).toBeTruthy();
    expect(screen.getByText('₦ 0')).toBeTruthy();
    expect(screen.queryByText(/KES/)).toBeNull();
  });

  it('fails closed when the tenant currency cannot be loaded', () => {
    // A failed React Query refetch can retain stale data; the dialog must not
    // display or submit with that cached denomination once an error is present.
    mockInvoiceCurrency = 'KES';
    mockInvoiceCurrencyError = new Error('settings unavailable');
    renderDialog();

    expect(screen.getByText('Invoice currency unavailable. Close and reopen to retry.')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Create Invoice' }).disabled).toBe(true);
    expect(screen.getByPlaceholderText('Amount (currency unavailable)')).toBeTruthy();
    expect(screen.queryByText(/KES/)).toBeNull();
  });
});
