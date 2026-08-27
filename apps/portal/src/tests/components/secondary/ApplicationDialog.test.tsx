import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, type, ...props }: any) => (
    <input value={value} onChange={onChange} placeholder={placeholder} type={type} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange, ...props }: any) => (
    <div data-testid="select" {...props}>
      <select value={value} onChange={(e) => onValueChange?.(e.target.value)}>
        {children}
      </select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('lucide-react', () => ({ default: () => <svg /> }));

import ApplicationDialog from '@/components/secondary/ApplicationDialog';
import { EMPTY_APPLICATION_FORM, COUNTRY_OPTIONS, type ApplicationFormData } from '@/components/secondary/ApplicationDialog.types';

const mockStudents = [
  { id: 's1', tenantId: 't1', firstName: 'Alice', lastName: 'Kamau' },
  { id: 's2', tenantId: 't1', firstName: 'Bob', lastName: 'Otieno' },
];

const defaultFormData: ApplicationFormData = EMPTY_APPLICATION_FORM('2025-01-01');

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  formData: defaultFormData,
  onFormChange: vi.fn(),
  onSubmit: vi.fn(),
  isPending: false,
  students: mockStudents,
  studentsLoading: false,
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ApplicationDialog', () => {
  it('renders without crashing when open', () => {
    const { container } = wrap(<ApplicationDialog {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('does not render when open is false', () => {
    wrap(<ApplicationDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog title', () => {
    wrap(<ApplicationDialog {...defaultProps} />);
    expect(screen.getByText('New University Application')).toBeTruthy();
  });

  it('renders dialog description', () => {
    wrap(<ApplicationDialog {...defaultProps} />);
    expect(screen.getByText(/Record a new university application/)).toBeTruthy();
  });

  it('renders Student label', () => {
    wrap(<ApplicationDialog {...defaultProps} />);
    expect(screen.getByText('Student *')).toBeTruthy();
  });

  it('renders University Name label', () => {
    wrap(<ApplicationDialog {...defaultProps} />);
    expect(screen.getByText('University Name *')).toBeTruthy();
  });

  it('renders Country label', () => {
    wrap(<ApplicationDialog {...defaultProps} />);
    expect(screen.getByText('Country *')).toBeTruthy();
  });

  it('renders Application Date label', () => {
    wrap(<ApplicationDialog {...defaultProps} />);
    expect(screen.getByText('Application Date')).toBeTruthy();
  });

  it('renders Program Applied For label', () => {
    wrap(<ApplicationDialog {...defaultProps} />);
    expect(screen.getByText('Program Applied For *')).toBeTruthy();
  });

  it('renders Application Reference label', () => {
    wrap(<ApplicationDialog {...defaultProps} />);
    expect(screen.getByText('Application Reference (optional)')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<ApplicationDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders Save Application button', () => {
    wrap(<ApplicationDialog {...defaultProps} />);
    expect(screen.getByText('Save Application')).toBeTruthy();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<ApplicationDialog {...defaultProps} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('calls onSubmit when Save clicked', () => {
    const onSubmit = vi.fn();
    wrap(<ApplicationDialog {...defaultProps} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByText('Save Application'));
    expect(onSubmit).toHaveBeenCalled();
  });

  it('shows Saving... when isPending is true', () => {
    wrap(<ApplicationDialog {...defaultProps} isPending={true} />);
    expect(screen.getByText('Saving...')).toBeTruthy();
  });

  it('disables save button when isPending', () => {
    wrap(<ApplicationDialog {...defaultProps} isPending={true} />);
    const saveBtn = screen.getByText('Saving...').closest('button') as HTMLButtonElement;
    expect(saveBtn.disabled).toBe(true);
  });

  it('shows Loading... in student select when studentsLoading', () => {
    wrap(<ApplicationDialog {...defaultProps} studentsLoading={true} />);
    expect(screen.getByText('Loading...')).toBeTruthy();
  });

  it('renders student names in select options', () => {
    wrap(<ApplicationDialog {...defaultProps} />);
    expect(screen.getByText('Alice Kamau')).toBeTruthy();
    expect(screen.getByText('Bob Otieno')).toBeTruthy();
  });

  it('exports COUNTRY_OPTIONS with Kenya', () => {
    const kenya = COUNTRY_OPTIONS.find(c => c.value === 'Kenya');
    expect(kenya).toBeTruthy();
  });

  it('exports EMPTY_APPLICATION_FORM factory', () => {
    const form = EMPTY_APPLICATION_FORM('2025-01-01');
    expect(form.applicationDate).toBe('2025-01-01');
    expect(form.studentId).toBe('');
  });
});
