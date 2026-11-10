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

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: any) => <div data-testid="dropdown-menu">{children}</div>,
  DropdownMenuTrigger: ({ children, asChild }: any) => (
    <div data-testid="dropdown-trigger">{children}</div>
  ),
  DropdownMenuContent: ({ children }: any) => (
    <div data-testid="dropdown-content">{children}</div>
  ),
  DropdownMenuItem: ({ children, onClick }: any) => (
    <div data-testid="dropdown-item" onClick={onClick} style={{ cursor: 'pointer' }}>{children}</div>
  ),
  DropdownMenuSeparator: () => <hr data-testid="dropdown-separator" />,
}));

import { ExportButton } from '@/components/analytics/ExportButton';
vi.mock('@/lib/release/clientRowExport', () => ({ CLIENT_ROW_EXPORT_ADMITTED: true }));

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ExportButton', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ExportButton />);
    expect(container).toBeTruthy();
  });

  it('renders Export button label', () => {
    const { getByText } = wrap(<ExportButton />);
    expect(getByText('Export')).toBeTruthy();
  });

  it('renders dropdown menu', () => {
    const { getByTestId } = wrap(<ExportButton />);
    expect(getByTestId('dropdown-menu')).toBeTruthy();
  });

  it('renders all export format options', () => {
    const { getByText } = wrap(<ExportButton />);
    expect(getByText('Export as CSV')).toBeTruthy();
    expect(getByText('Export as Excel')).toBeTruthy();
    expect(getByText('Export as PDF')).toBeTruthy();
    expect(getByText('Export as JSON')).toBeTruthy();
  });

  it('renders dropdown separator', () => {
    const { getByTestId } = wrap(<ExportButton />);
    expect(getByTestId('dropdown-separator')).toBeTruthy();
  });

  it('calls onExport with csv format when CSV item clicked', () => {
    const onExport = vi.fn();
    const { getByText } = wrap(<ExportButton onExport={onExport} />);
    fireEvent.click(getByText('Export as CSV'));
    expect(onExport).toHaveBeenCalledWith('csv');
  });

  it('calls onExport with excel format when Excel item clicked', () => {
    const onExport = vi.fn();
    const { getByText } = wrap(<ExportButton onExport={onExport} />);
    fireEvent.click(getByText('Export as Excel'));
    expect(onExport).toHaveBeenCalledWith('excel');
  });

  it('calls onExport with pdf format when PDF item clicked', () => {
    const onExport = vi.fn();
    const { getByText } = wrap(<ExportButton onExport={onExport} />);
    fireEvent.click(getByText('Export as PDF'));
    expect(onExport).toHaveBeenCalledWith('pdf');
  });

  it('calls onExport with json format when JSON item clicked', () => {
    const onExport = vi.fn();
    const { getByText } = wrap(<ExportButton onExport={onExport} />);
    fireEvent.click(getByText('Export as JSON'));
    expect(onExport).toHaveBeenCalledWith('json');
  });
});
