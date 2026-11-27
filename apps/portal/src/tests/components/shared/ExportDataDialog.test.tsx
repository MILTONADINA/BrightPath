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

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div data-testid="dialog-header">{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialog-description">{children}</div>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
  DialogTrigger: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-testid="button" {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/radio-group', () => ({
  RadioGroup: ({ children, value }: any) => (
    <div data-testid="radio-group" data-value={value}>{children}</div>
  ),
  RadioGroupItem: ({ value, id }: any) => (
    <input type="radio" value={value} id={id} data-testid={`radio-${value}`} onChange={() => {}} />
  ),
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ id, checked, onCheckedChange }: any) => (
    <input type="checkbox" id={id} checked={checked} onChange={() => onCheckedChange?.()} data-testid={`checkbox-${id}`} />
  ),
}));

vi.mock('./DateRangePicker', () => ({
  DateRangePicker: () => <div data-testid="date-range-picker" />,
}));

vi.mock('@/components/shared/DateRangePicker', () => ({
  DateRangePicker: () => <div data-testid="date-range-picker" />,
}));

vi.mock('react-day-picker', () => ({}));

import { ExportDataDialog } from '@/components/shared/ExportDataDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
};

describe('ExportDataDialog', () => {
  it('renders dialog when open', () => {
    wrap(<ExportDataDialog {...defaultProps} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('does not render when closed', () => {
    wrap(<ExportDataDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('shows default title Export Data', () => {
    wrap(<ExportDataDialog {...defaultProps} />);
    expect(screen.getByTestId('dialog-title')).toBeTruthy();
    expect(screen.getAllByText('Export Data').length).toBeGreaterThanOrEqual(1);
  });

  it('shows custom title', () => {
    wrap(<ExportDataDialog {...defaultProps} title="Export Students" />);
    expect(screen.getByText('Export Students')).toBeTruthy();
  });

  it('shows Export Format section', () => {
    wrap(<ExportDataDialog {...defaultProps} />);
    expect(screen.getByText('Export Format')).toBeTruthy();
  });

  it('shows format options', () => {
    wrap(<ExportDataDialog {...defaultProps} />);
    expect(screen.getByText('CSV (Comma-separated values)')).toBeTruthy();
    expect(screen.getByText('Excel (.xlsx)')).toBeTruthy();
    expect(screen.getByText('PDF Document')).toBeTruthy();
  });

  it('shows date range section', () => {
    wrap(<ExportDataDialog {...defaultProps} />);
    expect(screen.getByText('Date Range (Optional)')).toBeTruthy();
  });

  it('shows fields to export section', () => {
    wrap(<ExportDataDialog {...defaultProps} />);
    expect(screen.getByText('Fields to Export')).toBeTruthy();
  });

  it('renders default available fields as checkboxes', () => {
    wrap(<ExportDataDialog {...defaultProps} />);
    expect(screen.getByTestId('checkbox-Name')).toBeTruthy();
    expect(screen.getByTestId('checkbox-Email')).toBeTruthy();
  });

  it('renders custom available fields', () => {
    wrap(<ExportDataDialog {...defaultProps} availableFields={['Score', 'Grade']} />);
    expect(screen.getByTestId('checkbox-Score')).toBeTruthy();
    expect(screen.getByTestId('checkbox-Grade')).toBeTruthy();
  });

  it('shows Cancel button', () => {
    wrap(<ExportDataDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('calls onOpenChange when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<ExportDataDialog {...defaultProps} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows Export Data button', () => {
    wrap(<ExportDataDialog {...defaultProps} />);
    const buttons = screen.getAllByTestId('button');
    const exportBtn = buttons.find((b: any) => b.textContent?.includes('Export Data'));
    expect(exportBtn).toBeTruthy();
  });

  it('Export button disabled when no fields selected', () => {
    wrap(<ExportDataDialog {...defaultProps} availableFields={[]} />);
    const buttons = screen.getAllByTestId<HTMLButtonElement>('button');
    const exportBtn = buttons.find((b: any) => b.textContent?.includes('Export Data'));
    expect(exportBtn?.disabled).toBe(true);
  });
});
