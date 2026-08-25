import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { toast } from 'sonner';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { tenantTodayMock } = vi.hoisted(() => ({
  tenantTodayMock: vi.fn(() => '2026-08-21'),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false, user: { id: 'u1' } }),
}));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));

vi.mock('@/lib/date/tenant-day', () => ({ tenantToday: tenantTodayMock }));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('date-fns', () => ({
  format: (date: Date, fmt: string) => date.toDateString(),
}));

const borrowMutate = vi.fn();
const { useLibraryBooksMock } = vi.hoisted(() => ({
  useLibraryBooksMock: vi.fn(),
}));
vi.mock('@/hooks/useLibrary', () => ({
  useLibraryBooks: (filters?: unknown) => useLibraryBooksMock(filters),
  useBorrowBook: () => ({ mutate: borrowMutate, isPending: false }),
}));

vi.mock('@/hooks/queries/useStudents', () => ({
  useStudents: () => ({ data: [{ id: 'stu-1', first_name: 'John', last_name: 'Kamau', admission_number: '2024/001' }], isLoading: false }),
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children, id, ...props }: any) => <div data-testid={`select-trigger-${id}`} id={id} {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: ({ onSelect, selected, mode }: any) => (
    <div data-testid="calendar">
      <button
        data-testid="calendar-select-btn"
        onClick={() => onSelect?.(new Date('2025-01-15'))}
      >
        Select Jan 15
      </button>
    </div>
  ),
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: any) => <div data-testid="popover">{children}</div>,
  PopoverContent: ({ children }: any) => <div data-testid="popover-content">{children}</div>,
  PopoverTrigger: ({ children, asChild }: any) => <div data-testid="popover-trigger">{children}</div>,
}));

import { IssueBookDialog } from '@/components/library/IssueBookDialog';
import { isDueDateBeforeBorrowingDate } from '@/components/library/issue-book-dates';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={makeQC()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('IssueBookDialog', () => {
  beforeEach(() => {
    borrowMutate.mockClear();
    useLibraryBooksMock.mockReset().mockReturnValue({
      data: [{ id: 'book-1', title: 'Things Fall Apart' }],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    });
    (toast.error as ReturnType<typeof vi.fn>).mockClear();
    tenantTodayMock.mockClear();
  });

  it('rejects a due calendar date before the borrowing calendar date', () => {
    expect(isDueDateBeforeBorrowingDate(
      new Date(2026, 7, 17, 23, 59),
      '2026-08-18',
    )).toBe(true);
  });

  it('allows the borrowing date itself and a future due date', () => {
    const borrowed = '2026-08-18';
    expect(isDueDateBeforeBorrowingDate(new Date(2026, 7, 18, 0, 0), borrowed)).toBe(false);
    expect(isDueDateBeforeBorrowingDate(new Date(2026, 7, 19, 0, 0), borrowed)).toBe(false);
  });

  it('INV-TIME-001: anchors the borrowing guard to the tenant calendar day', () => {
    wrap(<IssueBookDialog open={true} onOpenChange={vi.fn()} />);

    expect(tenantTodayMock).toHaveBeenCalledWith('Pacific/Kiritimati');
  });

  it('renders nothing when open=false', () => {
    const { container } = wrap(<IssueBookDialog open={false} onOpenChange={vi.fn()} />);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open=true', () => {
    wrap(<IssueBookDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog')).toBeDefined();
  });

  it('renders Issue Book title', () => {
    wrap(<IssueBookDialog open={true} onOpenChange={vi.fn()} />);
    const matches = screen.getAllByText('Issue Book');
    expect(matches.length).toBeGreaterThan(0);
  });

  it('renders dialog description', () => {
    wrap(<IssueBookDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/Issue a book to a student from the library/i)).toBeDefined();
  });

  it('renders Student select trigger', () => {
    wrap(<IssueBookDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('select-trigger-student')).toBeDefined();
  });

  it('renders Book select trigger', () => {
    wrap(<IssueBookDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('select-trigger-book')).toBeDefined();
  });

  it('does not offer an issue date that the API cannot persist', () => {
    wrap(<IssueBookDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.queryByText('Issue Date')).toBeNull();
  });

  it('renders Due Date section', () => {
    wrap(<IssueBookDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Due Date')).toBeDefined();
  });

  it('renders Borrowing Guidelines', () => {
    wrap(<IssueBookDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Borrowing Guidelines:')).toBeDefined();
  });

  it('renders Cancel button', () => {
    wrap(<IssueBookDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeDefined();
  });

  it('calls onOpenChange(false) when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<IssueBookDialog open={true} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders Issue Book submit button', () => {
    wrap(<IssueBookDialog open={true} onOpenChange={vi.fn()} />);
    const btns = screen.getAllByText('Issue Book');
    // Title + button — at least one
    expect(btns.length).toBeGreaterThan(0);
  });

  it('renders Pick a date text for issue date', () => {
    wrap(<IssueBookDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getAllByText(/Pick a date/i).length).toBeGreaterThan(0);
  });

  it('renders only the persisted due-date calendar', () => {
    wrap(<IssueBookDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getAllByTestId('popover')).toHaveLength(1);
  });

  it('lists real student and book options from the queries', () => {
    wrap(<IssueBookDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/John Kamau - 2024\/001/)).toBeDefined();
    expect(screen.getByText('Things Fall Apart')).toBeDefined();
  });

  it('queries the server when staff search the issue-book catalogue', () => {
    wrap(<IssueBookDialog open={true} onOpenChange={vi.fn()} />);

    fireEvent.change(screen.getByPlaceholderText('Search by title or ISBN...'), {
      target: { value: '978-later-isbn' },
    });

    expect(useLibraryBooksMock).toHaveBeenLastCalledWith({
      available: true,
      search: '978-later-isbn',
    });
  });

  it('renders and retries an available-book failure without claiming an empty catalogue', () => {
    const refetch = vi.fn();
    useLibraryBooksMock.mockReturnValue({
      data: [],
      isLoading: false,
      isError: true,
      refetch,
    });
    wrap(<IssueBookDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Available books could not be loaded.')).toBeInTheDocument();
    expect(screen.queryByText('No available books match this search.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(screen.getAllByText('Issue Book').find((el) => el.tagName === 'BUTTON')).toBeDisabled();
  });

  it('blocks issuing when no student/book selected and does not call the mutation', () => {
    wrap(<IssueBookDialog open={true} onOpenChange={vi.fn()} />);
    const issueBtn = screen.getAllByText('Issue Book').find((el) => el.tagName === 'BUTTON');
    fireEvent.click(issueBtn!);
    expect(toast.error).toHaveBeenCalledWith('Please select a student and a book');
    expect(borrowMutate).not.toHaveBeenCalled();
  });
});
