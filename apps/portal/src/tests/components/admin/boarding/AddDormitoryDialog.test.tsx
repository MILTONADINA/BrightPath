import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/hooks/useBoarding', () => ({
  useCreateDormitory: () => ({ mutateAsync: vi.fn().mockResolvedValue({}), isPending: false }),
  useUpdateDormitory: () => ({ mutateAsync: vi.fn().mockResolvedValue({}), isPending: false }),
}));

vi.mock('@/hooks/queries/useStaff', () => ({
  useStaff: () => ({ data: [], error: null }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} type={type} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, ...props }: any) => <input id={id} {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ ...props }: any) => <textarea {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div data-testid="select">{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder || ''}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, id }: any) => (
    <input
      type="checkbox"
      id={id}
      checked={checked}
      onChange={(e) => onCheckedChange(e.target.checked)}
      data-testid="switch"
    />
  ),
}));

import { AddDormitoryDialog } from '@/components/admin/boarding/AddDormitoryDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AddDormitoryDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <AddDormitoryDialog open={false} onOpenChange={vi.fn()} />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders Add Dormitory title when creating', () => {
    const { getByText } = wrap(
      <AddDormitoryDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByText('Add Dormitory')).toBeTruthy();
  });

  it('renders Edit Dormitory title when editing', () => {
    const dormitory = {
      id: 'd1',
      name: 'Eagle House',
      capacity: 50,
      dormitory_type: 'male',
      gender_restriction: 'male',
      status: 'active',
      description: 'Boys dormitory',
      warden_id: undefined,
      is_active: true,
      tenant_id: 't1',
      created_at: '2024-01-01T00:00:00Z',
    };
    const { getByText } = wrap(
      <AddDormitoryDialog open={true} onOpenChange={vi.fn()} dormitory={dormitory} />
    );
    expect(getByText('Edit Dormitory')).toBeTruthy();
  });

  it('renders Dormitory Name field', () => {
    const { getByLabelText } = wrap(
      <AddDormitoryDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByLabelText('Dormitory Name *')).toBeTruthy();
  });

  it('renders Capacity as a required field', () => {
    const { getByLabelText } = wrap(
      <AddDormitoryDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByLabelText('Capacity *')).toBeTruthy();
  });

  it('renders Active switch', () => {
    const { getByTestId } = wrap(
      <AddDormitoryDialog open={true} onOpenChange={vi.fn()} />
    );
    expect(getByTestId('switch')).toBeTruthy();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    const { getByText } = wrap(
      <AddDormitoryDialog open={true} onOpenChange={onOpenChange} />
    );
    fireEvent.click(getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
