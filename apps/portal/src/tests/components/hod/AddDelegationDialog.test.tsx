import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('date-fns', () => ({
  format: (date: Date, fmt: string) => date.toISOString().split('T')[0],
}));

vi.mock('@/lib/api/hod', () => ({
  HOD_DELEGATION_PERMISSIONS: ['verify_grades'],
  fetchDepartmentStaffForDelegation: vi.fn().mockResolvedValue([
    { user_id: 'staff1', profiles: { full_name: 'Jane Doe', email: 'jane@school.edu' } },
    { user_id: 'staff2', profiles: { full_name: 'John Smith', email: 'john@school.edu' } },
  ]),
  createDelegationSimple: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select">
      <select value={value} onChange={(e) => onValueChange(e.target.value)}>{children}</select>
    </div>
  ),
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, value, onChange, placeholder, rows }: any) => (
    <textarea id={id} value={value} onChange={onChange} placeholder={placeholder} rows={rows} />
  ),
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: ({ onSelect, selected }: any) => (
    <div data-testid="calendar">
      <button onClick={() => onSelect(new Date('2026-06-01'))}>Select Date</button>
    </div>
  ),
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: any) => <div>{children}</div>,
  PopoverTrigger: ({ children, asChild }: any) => <div>{children}</div>,
  PopoverContent: ({ children }: any) => <div data-testid="popover-content">{children}</div>,
}));

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

describe('AddDelegationDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders nothing when open=false', async () => {
    const { AddDelegationDialog } = await import('@/components/hod/AddDelegationDialog');
    const { container } = render(
      <Wrapper>
        <AddDelegationDialog open={false} onOpenChange={vi.fn()} departmentId="dept1" />
      </Wrapper>
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open=true', async () => {
    const { AddDelegationDialog } = await import('@/components/hod/AddDelegationDialog');
    render(
      <Wrapper>
        <AddDelegationDialog open={true} onOpenChange={vi.fn()} departmentId="dept1" />
      </Wrapper>
    );
    expect(screen.getByTestId('dialog')).toBeDefined();
    expect(screen.getByText('Add Delegation')).toBeDefined();
  });

  it('renders grant description text', async () => {
    const { AddDelegationDialog } = await import('@/components/hod/AddDelegationDialog');
    render(
      <Wrapper>
        <AddDelegationDialog open={true} onOpenChange={vi.fn()} departmentId="dept1" />
      </Wrapper>
    );
    expect(screen.getByText(/grant a department permission/i)).toBeDefined();
  });

  it('renders Staff Member and Permission labels', async () => {
    const { AddDelegationDialog } = await import('@/components/hod/AddDelegationDialog');
    render(
      <Wrapper>
        <AddDelegationDialog open={true} onOpenChange={vi.fn()} departmentId="dept1" />
      </Wrapper>
    );
    expect(screen.getByText('Staff Member')).toBeDefined();
    expect(screen.getByText('Permission')).toBeDefined();
  });

  it('Grant Permission button is disabled when nothing is selected', async () => {
    const { AddDelegationDialog } = await import('@/components/hod/AddDelegationDialog');
    render(
      <Wrapper>
        <AddDelegationDialog open={true} onOpenChange={vi.fn()} departmentId="dept1" />
      </Wrapper>
    );
    const btn = screen.getByText('Grant Permission');
    expect((btn as HTMLButtonElement).disabled).toBe(true);
  });

  it('calls onOpenChange(false) when Cancel clicked', async () => {
    const { AddDelegationDialog } = await import('@/components/hod/AddDelegationDialog');
    const onOpenChange = vi.fn();
    render(
      <Wrapper>
        <AddDelegationDialog open={true} onOpenChange={onOpenChange} departmentId="dept1" />
      </Wrapper>
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders calendar popover for expiration date', async () => {
    const { AddDelegationDialog } = await import('@/components/hod/AddDelegationDialog');
    render(
      <Wrapper>
        <AddDelegationDialog open={true} onOpenChange={vi.fn()} departmentId="dept1" />
      </Wrapper>
    );
    expect(screen.getByText(/expiration date/i)).toBeDefined();
  });

  it('renders notes textarea', async () => {
    const { AddDelegationDialog } = await import('@/components/hod/AddDelegationDialog');
    render(
      <Wrapper>
        <AddDelegationDialog open={true} onOpenChange={vi.fn()} departmentId="dept1" />
      </Wrapper>
    );
    expect(screen.getByText(/notes/i)).toBeDefined();
    expect(screen.getByPlaceholderText(/while I'm on medical leave/i)).toBeDefined();
  });

  it('exposes only the canonical permission that has a live backend guard', async () => {
    const { AddDelegationDialog } = await import('@/components/hod/AddDelegationDialog');
    render(<Wrapper><AddDelegationDialog open onOpenChange={vi.fn()} departmentId="dept1" /></Wrapper>);
    expect(screen.getByRole('option', { name: 'Verify Grades' })).toBeInTheDocument();
    expect(screen.queryByText(/manage assessments|view reports|approve grades|manage curriculum/i)).toBeNull();
  });

  it('distinguishes a staff lookup failure and retries it', async () => {
    const api = await import('@/lib/api/hod');
    vi.mocked(api.fetchDepartmentStaffForDelegation).mockRejectedValueOnce(new Error('staff unavailable'));
    const { AddDelegationDialog } = await import('@/components/hod/AddDelegationDialog');
    render(<Wrapper><AddDelegationDialog open onOpenChange={vi.fn()} departmentId="dept1" /></Wrapper>);
    expect(await screen.findByText('Department staff unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No eligible staff found')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /try again|retry/i }));
    await waitFor(() => expect(api.fetchDepartmentStaffForDelegation).toHaveBeenCalledTimes(2));
  });
});
