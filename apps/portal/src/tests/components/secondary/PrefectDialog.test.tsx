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

vi.mock('@/lib/api/institution', () => ({
  getPrefectBoard: vi.fn().mockResolvedValue([]),
  appointPrefect: vi.fn().mockResolvedValue({}),
}));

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

import PrefectDialog from '@/components/secondary/PrefectDialog';
import { emptyPrefectForm, HOUSES, type PrefectFormData } from '@/components/secondary/PrefectDialog.types';

const mockStudents = [
  { id: 's1', first_name: 'Alice', last_name: 'Kamau' },
  { id: 's2', first_name: 'Bob', last_name: 'Otieno' },
];

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  formData: emptyPrefectForm('2026-08-21') as PrefectFormData,
  onFormChange: vi.fn(),
  onSubmit: vi.fn(),
  isPending: false,
  students: mockStudents,
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PrefectDialog', () => {
  it('renders without crashing when open', () => {
    const { container } = wrap(<PrefectDialog {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('does not render when open is false', () => {
    wrap(<PrefectDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog title Appoint Prefect', () => {
    wrap(<PrefectDialog {...defaultProps} />);
    expect(screen.getByText('Appoint Prefect')).toBeTruthy();
  });

  it('renders dialog description', () => {
    wrap(<PrefectDialog {...defaultProps} />);
    expect(screen.getByText(/Assign a student to a leadership position/)).toBeTruthy();
  });

  it('renders Student label', () => {
    wrap(<PrefectDialog {...defaultProps} />);
    expect(screen.getByText('Student')).toBeTruthy();
  });

  it('renders Category label', () => {
    wrap(<PrefectDialog {...defaultProps} />);
    expect(screen.getByText('Category')).toBeTruthy();
  });

  it('renders Position label', () => {
    wrap(<PrefectDialog {...defaultProps} />);
    expect(screen.getByText('Position')).toBeTruthy();
  });

  it('renders Appointment Date label', () => {
    wrap(<PrefectDialog {...defaultProps} />);
    expect(screen.getByText('Appointment Date')).toBeTruthy();
  });

  it('renders Responsibilities label', () => {
    wrap(<PrefectDialog {...defaultProps} />);
    expect(screen.getByText('Responsibilities (comma separated)')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<PrefectDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders Appoint button', () => {
    wrap(<PrefectDialog {...defaultProps} />);
    expect(screen.getByText('Appoint')).toBeTruthy();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<PrefectDialog {...defaultProps} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows Appointing... when isPending is true', () => {
    const formData = { ...emptyPrefectForm('2026-08-21'), student_id: 's1', position: 'Head Boy' };
    wrap(<PrefectDialog {...defaultProps} formData={formData} isPending={true} />);
    expect(screen.getByText('Appointing...')).toBeTruthy();
  });

  it('renders student options', () => {
    wrap(<PrefectDialog {...defaultProps} />);
    expect(screen.getByText('Alice Kamau')).toBeTruthy();
    expect(screen.getByText('Bob Otieno')).toBeTruthy();
  });

  it('does not render house select label when category is school', () => {
    wrap(<PrefectDialog {...defaultProps} />);
    // The House label should not appear as a standalone label
    const labels = Array.from(document.querySelectorAll('label'));
    const houseLabel = labels.find(l => l.textContent?.trim() === 'House');
    expect(houseLabel).toBeUndefined();
  });

  it('renders Eagles option when category is house', () => {
    const formData = { ...emptyPrefectForm('2026-08-21'), category: 'house' as const };
    wrap(<PrefectDialog {...defaultProps} formData={formData} />);
    expect(screen.getByText('Eagles')).toBeTruthy();
  });

  it('exports HOUSES with Eagles', () => {
    expect(HOUSES).toContain('Eagles');
  });

  it('builds an empty school-category form with the caller tenant day', () => {
    expect(emptyPrefectForm('2026-08-22')).toMatchObject({
      category: 'school',
      appointed_date: '2026-08-22',
    });
  });
});
