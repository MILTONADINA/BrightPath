import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open, onOpenChange }: any) => (
    <div data-testid="dialog" data-open={open}>{children}</div>
  ),
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div data-testid="dialog-header">{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialog-description">{children}</div>,
  DialogTrigger: ({ children, asChild }: any) => (
    <div data-testid="dialog-trigger">{children}</div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} data-testid="button" {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, type, accept, onChange, disabled }: any) => (
    <input
      id={id}
      type={type}
      accept={accept}
      onChange={onChange}
      disabled={disabled}
      data-testid={`input-${id || type}`}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));

import { ImportDialog } from '@/components/shared/ImportDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  title: 'Import Students',
  description: 'Upload a CSV file to import students.',
  templateFields: ['Name', 'Email', 'DOB'],
  onImport: vi.fn().mockResolvedValue(undefined),
};

describe('ImportDialog', () => {
  it('renders the trigger button with Import label', () => {
    wrap(<ImportDialog {...defaultProps} />);
    const buttons = screen.getAllByTestId('button');
    const importBtn = buttons.find((b: any) => b.textContent?.includes('Import'));
    expect(importBtn).toBeTruthy();
  });

  it('renders dialog content', () => {
    wrap(<ImportDialog {...defaultProps} />);
    expect(screen.getByTestId('dialog-content')).toBeTruthy();
  });

  it('shows dialog title', () => {
    wrap(<ImportDialog {...defaultProps} />);
    expect(screen.getByText('Import Students')).toBeTruthy();
  });

  it('shows dialog description', () => {
    wrap(<ImportDialog {...defaultProps} />);
    expect(screen.getByText('Upload a CSV file to import students.')).toBeTruthy();
  });

  it('shows informational alert', () => {
    wrap(<ImportDialog {...defaultProps} />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('shows CSV file label', () => {
    wrap(<ImportDialog {...defaultProps} />);
    expect(screen.getByText('CSV File')).toBeTruthy();
  });

  it('renders file input with accept .csv', () => {
    wrap(<ImportDialog {...defaultProps} />);
    const fileInput = screen.getByTestId('input-file') as HTMLInputElement;
    expect(fileInput.accept).toBe('.csv');
  });

  it('shows Download Template button', () => {
    wrap(<ImportDialog {...defaultProps} />);
    expect(screen.getByText('Download Template')).toBeTruthy();
  });

  it('shows Cancel button', () => {
    wrap(<ImportDialog {...defaultProps} />);
    const buttons = screen.getAllByTestId('button');
    const cancelBtn = buttons.find((b: any) => b.textContent === 'Cancel');
    expect(cancelBtn).toBeTruthy();
  });

  it('shows Import button initially disabled (no file)', () => {
    wrap(<ImportDialog {...defaultProps} />);
    const buttons = screen.getAllByTestId('button');
    const importActionBtn = buttons.find(
      (b: any) => b.textContent === 'Import' && !b.parentElement?.getAttribute('data-testid')?.includes('trigger')
    );
    expect(importActionBtn?.disabled).toBe(true);
  });

  it('file input is disabled when isImporting', () => {
    wrap(<ImportDialog {...defaultProps} isImporting />);
    const fileInput = screen.getByTestId('input-file') as HTMLInputElement;
    expect(fileInput.disabled).toBe(true);
  });

  it('shows Importing... when isImporting is true', () => {
    wrap(<ImportDialog {...defaultProps} isImporting />);
    expect(screen.getByText('Importing...')).toBeTruthy();
  });

  it('renders upload icon area in trigger', () => {
    wrap(<ImportDialog {...defaultProps} />);
    // Trigger contains "Import" text
    const trigger = screen.getByTestId('dialog-trigger');
    expect(trigger.textContent).toContain('Import');
  });
});
