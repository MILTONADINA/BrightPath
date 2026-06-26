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

vi.mock('@/components/ui/button', () => ({ Button: ({ children, onClick, disabled, ...p }: any) => <button onClick={onClick} disabled={disabled} {...p}>{children}</button> }));
vi.mock('@/components/ui/input', () => ({ Input: ({ onChange, value, ...p }: any) => <input onChange={onChange} value={value} {...p} /> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...p }: any) => <label {...p}>{children}</label> }));
vi.mock('@/components/ui/textarea', () => ({ Textarea: ({ onChange, value, ...p }: any) => <textarea onChange={onChange} value={value} {...p} /> }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange }: any) => <div onClick={() => onValueChange?.('sports')}>{children}</div>,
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
}));

import { CreateActivityDialog } from '@/pages/admin/CreateActivityDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultActivity = {
  name: '',
  description: '',
  category: 'sports',
  schedule: '',
  location: '',
  max_participants: 30,
};

describe('CreateActivityDialog', () => {
  it('renders dialog when open=true', () => {
    wrap(
      <CreateActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultActivity}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByTestId('dialog')).toBeTruthy();
    expect(screen.getByText('Create New Activity')).toBeTruthy();
  });

  it('does not render when open=false', () => {
    wrap(
      <CreateActivityDialog
        open={false}
        onOpenChange={vi.fn()}
        formData={defaultActivity}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders form fields', () => {
    wrap(
      <CreateActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultActivity}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByText('Activity Name')).toBeTruthy();
    expect(screen.getByText('Category')).toBeTruthy();
    expect(screen.getByText('Description')).toBeTruthy();
    expect(screen.getByText('Schedule')).toBeTruthy();
    expect(screen.getByText('Location')).toBeTruthy();
    expect(screen.getByText('Max Participants')).toBeTruthy();
  });

  it('Create Activity button is disabled when name is empty', () => {
    wrap(
      <CreateActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={{ ...defaultActivity, name: '' }}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    const btn = screen.getByText('Create Activity').closest('button');
    expect(btn).toHaveProperty('disabled', true);
  });

  it('Create Activity button is enabled when name is set', () => {
    wrap(
      <CreateActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={{ ...defaultActivity, name: 'Basketball Club' }}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    const btn = screen.getByText('Create Activity').closest('button');
    expect(btn).toHaveProperty('disabled', false);
  });

  it('shows Creating... when isPending=true', () => {
    wrap(
      <CreateActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={{ ...defaultActivity, name: 'Basketball Club' }}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={true}
      />
    );
    expect(screen.getByText('Creating...')).toBeTruthy();
  });

  it('calls onSubmit when button is clicked', () => {
    const onSubmit = vi.fn();
    wrap(
      <CreateActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={{ ...defaultActivity, name: 'Basketball Club' }}
        onFormDataChange={vi.fn()}
        onSubmit={onSubmit}
        isPending={false}
      />
    );
    fireEvent.click(screen.getByText('Create Activity'));
    expect(onSubmit).toHaveBeenCalled();
  });

  it('calls onOpenChange when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    wrap(
      <CreateActivityDialog
        open={true}
        onOpenChange={onOpenChange}
        formData={defaultActivity}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('does not crash when formData is undefined (render-time guard)', () => {
    expect(() =>
      wrap(
        <CreateActivityDialog
          open={true}
          onOpenChange={vi.fn()}
          formData={undefined as any}
          onFormDataChange={vi.fn()}
          onSubmit={vi.fn()}
          isPending={false}
        />
      )
    ).not.toThrow();
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('honors caller-supplied categoryOptions', () => {
    wrap(
      <CreateActivityDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultActivity}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
        categoryOptions={[{ value: 'sports', label: 'Sports' }, { value: 'arts', label: 'Arts & Music' }]}
      />
    );
    expect(screen.getByText('Arts & Music')).toBeTruthy();
  });
});
