import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// The programme picker reads the signed-in person; no school is chosen here.
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => null }) }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ children, open }: any) => open ? <div data-testid="alert-dialog">{children}</div> : null,
  AlertDialogContent: ({ children }: any) => <div>{children}</div>,
  AlertDialogHeader: ({ children }: any) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: any) => <h3>{children}</h3>,
  AlertDialogDescription: ({ children }: any) => <p>{children}</p>,
  AlertDialogFooter: ({ children }: any) => <div>{children}</div>,
  AlertDialogCancel: ({ children }: any) => <button>{children}</button>,
  AlertDialogAction: ({ children, onClick }: any) => <button onClick={onClick}>{children}</button>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, id, ...props }: any) => (
    <input id={id} value={value} onChange={onChange} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, id, ...props }: any) => (
    <textarea id={id} value={value} onChange={onChange} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div data-testid="select">{children}</div>,
  SelectTrigger: ({ children }: any) => <div data-testid="select-trigger">{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder || ''}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

import { ResearchProjectDialog, DeleteResearchProjectDialog } from '@/components/admin/ResearchProjectDialog';
import { INITIAL_FORM_DATA } from '@/components/admin/ResearchProjectDialog.types';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ResearchProjectDialog', () => {
  const defaultProps = {
    open: true,
    onOpenChange: vi.fn(),
    formData: { ...INITIAL_FORM_DATA },
    setFormData: vi.fn(),
    isEditing: false,
    onSave: vi.fn(),
    isSaving: false,
  };

  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <ResearchProjectDialog {...defaultProps} open={false} />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders Add Research Project title when not editing', () => {
    const { getByText } = wrap(<ResearchProjectDialog {...defaultProps} />);
    expect(getByText('Add Research Project')).toBeTruthy();
  });

  it('renders Edit Research Project title when editing', () => {
    const { getByText } = wrap(
      <ResearchProjectDialog {...defaultProps} isEditing={true} />
    );
    expect(getByText('Edit Research Project')).toBeTruthy();
  });

  it('shows Saving... when isSaving', () => {
    const { getByText } = wrap(
      <ResearchProjectDialog {...defaultProps} isSaving={true} />
    );
    expect(getByText('Saving...')).toBeTruthy();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    const { getByText } = wrap(
      <ResearchProjectDialog {...defaultProps} onOpenChange={onOpenChange} />
    );
    fireEvent.click(getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('exports INITIAL_FORM_DATA with expected keys', () => {
    expect(INITIAL_FORM_DATA).toHaveProperty('title');
    expect(INITIAL_FORM_DATA).toHaveProperty('abstract');
    expect(INITIAL_FORM_DATA).toHaveProperty('research_type');
    expect(INITIAL_FORM_DATA.status).toBe('proposal');
  });
});

describe('DeleteResearchProjectDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <DeleteResearchProjectDialog open={false} onOpenChange={vi.fn()} onConfirm={vi.fn()} />
    );
    expect(queryByTestId('alert-dialog')).toBeNull();
  });

  it('renders alert dialog when open', () => {
    const { getByTestId } = wrap(
      <DeleteResearchProjectDialog open={true} onOpenChange={vi.fn()} onConfirm={vi.fn()} />
    );
    expect(getByTestId('alert-dialog')).toBeTruthy();
  });

  it('calls onConfirm when Delete clicked', () => {
    const onConfirm = vi.fn();
    const { getByText } = wrap(
      <DeleteResearchProjectDialog open={true} onOpenChange={vi.fn()} onConfirm={onConfirm} />
    );
    fireEvent.click(getByText('Delete'));
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
