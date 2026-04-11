import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...p }: any) => <button onClick={onClick} disabled={disabled} {...p}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ onChange, value, ...p }: any) => <input onChange={onChange} value={value ?? ''} {...p} />,
}));

vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...p }: any) => <label {...p}>{children}</label> }));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ onChange, value, ...p }: any) => <textarea onChange={onChange} value={value ?? ''} {...p} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange }: any) => <div onClick={() => onValueChange?.('academic')}>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <span />,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/lib/api/institution', () => ({}));

import { CreateClubDialog } from '@/pages/jss/CreateClubDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const categories = [
  { value: 'all', label: 'All Clubs' },
  { value: 'academic', label: 'Academic' },
  { value: 'sports', label: 'Sports' },
];

const defaultFormData = { name: '', category: '' as any, description: '', meetingSchedule: '' };

describe('CreateClubDialog', () => {
  it('renders dialog when open=true', () => {
    wrap(
      <CreateClubDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        categories={categories}
      />
    );
    expect(screen.getByTestId('dialog')).toBeTruthy();
    expect(screen.getByText('Create New Club')).toBeTruthy();
  });

  it('does not render when open=false', () => {
    wrap(
      <CreateClubDialog
        open={false}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        categories={categories}
      />
    );
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders all form fields', () => {
    wrap(
      <CreateClubDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        categories={categories}
      />
    );
    expect(screen.getByText('Club Name *')).toBeTruthy();
    expect(screen.getByText('Category *')).toBeTruthy();
    expect(screen.getByText('Description')).toBeTruthy();
    expect(screen.getByText('Meeting Schedule')).toBeTruthy();
  });

  it('shows Creating... when isPending=true', () => {
    wrap(
      <CreateClubDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isPending={true}
        categories={categories}
      />
    );
    expect(screen.getByText('Creating...')).toBeTruthy();
  });

  it('calls onSubmit when Create Club is clicked', () => {
    const onSubmit = vi.fn();
    wrap(
      <CreateClubDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={onSubmit}
        isPending={false}
        categories={categories}
      />
    );
    fireEvent.click(screen.getByText('Create Club'));
    expect(onSubmit).toHaveBeenCalled();
  });

  it('calls onOpenChange(false) when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    wrap(
      <CreateClubDialog
        open={true}
        onOpenChange={onOpenChange}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        categories={categories}
      />
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('filters out "all" from category options', () => {
    wrap(
      <CreateClubDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        categories={categories}
      />
    );
    // "All Clubs" should not appear as a selectable category item
    expect(screen.queryByText('All Clubs')).toBeNull();
  });
});
