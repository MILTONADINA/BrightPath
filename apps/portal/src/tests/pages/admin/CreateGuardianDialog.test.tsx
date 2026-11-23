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

vi.mock('@/hooks/useGuardians', () => ({ useGuardians: () => ({ data: [], isLoading: false }) }));

vi.mock('@/components/ui/button', () => ({ Button: ({ children, onClick, disabled, ...p }: any) => <button onClick={onClick} disabled={disabled} data-testid={typeof children === 'string' ? `btn-${children.toLowerCase().replace(/\s+/g, '-')}` : undefined} {...p}>{children}</button> }));
vi.mock('@/components/ui/input', () => ({ Input: ({ onChange, value, id, ...p }: any) => <input onChange={onChange} value={value} id={id} {...p} /> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, htmlFor, ...p }: any) => <label htmlFor={htmlFor} {...p}>{children}</label> }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <button data-value={value} onClick={() => {}}>{children}</button>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder || ''}</span>,
}));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
  DialogHeader: ({ children }: any) => <div data-testid="dialog-header">{children}</div>,
  DialogTitle: ({ children }: any) => <h2 data-testid="dialog-title">{children}</h2>,
}));

import { CreateGuardianDialog } from '@/pages/admin/CreateGuardianDialog';
import type { CreateGuardianInput } from '@/hooks/useGuardians';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultGuardian: CreateGuardianInput = {
  first_name: '',
  last_name: '',
  phone_primary: '',
  email: '',
  title: undefined,
  preferred_contact_method: 'sms',
};

const filledGuardian: CreateGuardianInput = {
  ...defaultGuardian,
  first_name: 'John',
  last_name: 'Doe',
  phone_primary: '+254712345678',
};

describe('CreateGuardianDialog', () => {
  it('renders dialog when open=true', () => {
    wrap(
      <CreateGuardianDialog
        open={true}
        onOpenChange={vi.fn()}
        guardian={defaultGuardian}
        onGuardianChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.getByTestId('dialog')).toBeTruthy();
    expect(screen.getByTestId('dialog-title')).toBeTruthy();
  });

  it('does not render when open=false', () => {
    wrap(
      <CreateGuardianDialog
        open={false}
        onOpenChange={vi.fn()}
        guardian={defaultGuardian}
        onGuardianChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders all form fields', () => {
    wrap(
      <CreateGuardianDialog
        open={true}
        onOpenChange={vi.fn()}
        guardian={defaultGuardian}
        onGuardianChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    // FR-011: the required rule is stated in the label text itself, so it
    // survives with colour removed. Optional fields say "(optional)".
    expect(screen.getByText('Title (optional)', { selector: 'label' })).toBeTruthy();
    expect(screen.getByText('Given name or names', { selector: 'label' })).toBeTruthy();
    expect(screen.getByText('Family name (optional)', { selector: 'label' })).toBeTruthy();
    expect(screen.getByText('Phone (Primary) (required)', { selector: 'label' })).toBeTruthy();
    expect(screen.getByText('Guardian email (optional)', { selector: 'label' })).toBeTruthy();
    expect(screen.getByText('Preferred Contact Method', { selector: 'label' })).toBeTruthy();
  });

  it('Add Guardian button is disabled when required fields are empty', () => {
    wrap(
      <CreateGuardianDialog
        open={true}
        onOpenChange={vi.fn()}
        guardian={defaultGuardian}
        onGuardianChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    // DialogTitle + button both say "Add Guardian" — get button from footer
    const footer = screen.getByTestId('dialog-footer');
    const btn = footer.querySelector('button[data-testid="btn-add-guardian"]');
    expect(btn).toBeTruthy();
    expect((btn as HTMLButtonElement).disabled).toBe(true);
  });

  it('Add Guardian button is enabled when required fields are filled', () => {
    wrap(
      <CreateGuardianDialog
        open={true}
        onOpenChange={vi.fn()}
        guardian={filledGuardian}
        onGuardianChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    const footer = screen.getByTestId('dialog-footer');
    const btn = footer.querySelector('button[data-testid="btn-add-guardian"]');
    expect(btn).toBeTruthy();
    expect((btn as HTMLButtonElement).disabled).toBe(false);
  });

  it('shows Adding... when isPending=true', () => {
    wrap(
      <CreateGuardianDialog
        open={true}
        onOpenChange={vi.fn()}
        guardian={filledGuardian}
        onGuardianChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={true}
      />
    );
    expect(screen.getByText('Adding...')).toBeTruthy();
  });

  it('calls onSubmit when Add Guardian button is clicked', () => {
    const onSubmit = vi.fn();
    wrap(
      <CreateGuardianDialog
        open={true}
        onOpenChange={vi.fn()}
        guardian={filledGuardian}
        onGuardianChange={vi.fn()}
        onSubmit={onSubmit}
        isPending={false}
      />
    );
    const footer = screen.getByTestId('dialog-footer');
    const btn = footer.querySelector('button[data-testid="btn-add-guardian"]');
    fireEvent.click(btn!);
    expect(onSubmit).toHaveBeenCalled();
  });

  it('calls onOpenChange(false) when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    wrap(
      <CreateGuardianDialog
        open={true}
        onOpenChange={onOpenChange}
        guardian={defaultGuardian}
        onGuardianChange={vi.fn()}
        onSubmit={vi.fn()}
        isPending={false}
      />
    );
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
