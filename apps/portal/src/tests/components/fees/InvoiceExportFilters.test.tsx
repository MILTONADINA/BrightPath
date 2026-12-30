import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('date-fns', () => ({
  format: (_date: Date, _fmt: string) => 'Jan 1, 2026',
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant }: any) => (
    <button onClick={onClick} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange, id }: any) => (
    <input type="checkbox" id={id} checked={checked} onChange={(e) => onCheckedChange && onCheckedChange(e.target.checked)} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select value={value} onChange={(e) => onValueChange && onValueChange(e.target.value)}>
        {children}
      </select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: ({ onSelect, selected }: any) => (
    <div data-testid="calendar" data-selected={selected?.toISOString()}>
      <button onClick={() => onSelect && onSelect(new Date('2026-03-01'))}>Pick Date</button>
    </div>
  ),
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children }: any) => <div>{children}</div>,
  PopoverContent: ({ children }: any) => <div data-testid="popover-content">{children}</div>,
  PopoverTrigger: ({ children }: any) => <div data-testid="popover-trigger">{children}</div>,
}));

vi.mock('@mui/material/Box', () => ({
  default: ({ children, component, ...props }: any) => {
    const Tag = component || 'div';
    return <Tag {...props}>{children}</Tag>;
  },
}));

import { InvoiceExportFilters } from '@/components/fees/InvoiceExportFilters';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={makeQc()}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );

const defaultProps = {
  startDate: undefined,
  setStartDate: vi.fn(),
  endDate: undefined,
  setEndDate: vi.fn(),
  selectedClass: 'all',
  setSelectedClass: vi.fn(),
  selectedTerm: 'all',
  setSelectedTerm: vi.fn(),
  selectedStatus: 'all',
  setSelectedStatus: vi.fn(),
  includeItems: false,
  setIncludeItems: vi.fn(),
  classes: [{ id: 'cs1', name: 'Grade 1' }, { id: 'cs2', name: 'Grade 2' }],
  terms: [{ id: 't1', name: 'Term 1' }, { id: 't2', name: 'Term 2' }],
  validationError: null,
};

describe('InvoiceExportFilters', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('reflects the "all" filters and unchecked line items, emitting no setter calls on render', () => {
    wrap(<InvoiceExportFilters {...defaultProps} />);
    expect(screen.getAllByRole('combobox').map((c) => (c as HTMLSelectElement).value)).toEqual(['all', 'all', 'all']);
    expect(screen.getByRole('checkbox')).not.toBeChecked();
    expect(defaultProps.setSelectedClass).not.toHaveBeenCalled();
    expect(defaultProps.setSelectedTerm).not.toHaveBeenCalled();
    expect(defaultProps.setSelectedStatus).not.toHaveBeenCalled();
    expect(defaultProps.setIncludeItems).not.toHaveBeenCalled();
  });

  it('shows Date Range section label', () => {
    wrap(<InvoiceExportFilters {...defaultProps} />);
    expect(screen.getByText('Date Range')).toBeInTheDocument();
  });

  it('shows Start Date label', () => {
    wrap(<InvoiceExportFilters {...defaultProps} />);
    expect(screen.getByText('Start Date')).toBeInTheDocument();
  });

  it('shows End Date label', () => {
    wrap(<InvoiceExportFilters {...defaultProps} />);
    expect(screen.getByText('End Date')).toBeInTheDocument();
  });

  it('shows Class/Grade selector label', () => {
    wrap(<InvoiceExportFilters {...defaultProps} />);
    expect(screen.getByText('Class/Grade')).toBeInTheDocument();
  });

  it('shows Term selector label', () => {
    wrap(<InvoiceExportFilters {...defaultProps} />);
    expect(screen.getByText('Term')).toBeInTheDocument();
  });

  it('shows Invoice Status selector label', () => {
    wrap(<InvoiceExportFilters {...defaultProps} />);
    expect(screen.getByText('Invoice Status')).toBeInTheDocument();
  });

  it('shows Export Options section', () => {
    wrap(<InvoiceExportFilters {...defaultProps} />);
    expect(screen.getByText('Export Options')).toBeInTheDocument();
  });

  it('does not advertise guardian data the invoice list does not return', () => {
    wrap(<InvoiceExportFilters {...defaultProps} />);
    expect(screen.queryByText('Include guardian contact details')).toBeNull();
  });

  it('shows include invoice line items checkbox label', () => {
    wrap(<InvoiceExportFilters {...defaultProps} />);
    expect(screen.getByText('Include invoice line items breakdown')).toBeInTheDocument();
  });

  it('shows validation error when provided', () => {
    wrap(<InvoiceExportFilters {...defaultProps} validationError="Start date must be before end date" />);
    expect(screen.getByText('Start date must be before end date')).toBeInTheDocument();
  });

  it('does not show validation error when null', () => {
    wrap(<InvoiceExportFilters {...defaultProps} validationError={null} />);
    expect(screen.queryByText('Start date must be before end date')).not.toBeInTheDocument();
  });

  it('shows "Select date" placeholder for start date button', () => {
    wrap(<InvoiceExportFilters {...defaultProps} />);
    expect(screen.getAllByText('Select date').length).toBeGreaterThanOrEqual(1);
  });

  it('shows class options', () => {
    wrap(<InvoiceExportFilters {...defaultProps} />);
    expect(screen.getByText('Grade 1')).toBeInTheDocument();
    expect(screen.getByText('Grade 2')).toBeInTheDocument();
  });

  it('shows term options', () => {
    wrap(<InvoiceExportFilters {...defaultProps} />);
    expect(screen.getByText('Term 1')).toBeInTheDocument();
  });

  it('shows all invoice status options', () => {
    wrap(<InvoiceExportFilters {...defaultProps} />);
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(screen.getByText('Paid')).toBeInTheDocument();
    expect(screen.getByText('Overdue')).toBeInTheDocument();
  });

  it('offers only the All Classes / All Terms options when classes and terms are undefined', () => {
    wrap(<InvoiceExportFilters {...defaultProps} classes={undefined} terms={undefined} />);
    const [classSelect, termSelect] = screen.getAllByRole('combobox');
    expect(Array.from((classSelect as HTMLSelectElement).options).map((o) => o.textContent)).toEqual(['All Classes']);
    expect(Array.from((termSelect as HTMLSelectElement).options).map((o) => o.textContent)).toEqual(['All Terms']);
    expect(screen.queryByText('Grade 1')).toBeNull();
  });
});
