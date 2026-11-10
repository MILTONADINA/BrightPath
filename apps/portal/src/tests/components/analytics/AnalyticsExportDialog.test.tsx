import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const {
  mockAddRow,
  mockAddWorksheet,
  mockAnchorClick,
  mockCreateObjectURL,
  mockExportToCSV,
  mockExportToJSON,
  mockRevokeObjectURL,
  mockWriteBuffer,
} = vi.hoisted(() => ({
  mockAddRow: vi.fn(),
  mockAddWorksheet: vi.fn(),
  mockAnchorClick: vi.fn(),
  mockCreateObjectURL: vi.fn(() => 'blob:analytics-export'),
  mockExportToCSV: vi.fn(),
  mockExportToJSON: vi.fn(),
  mockRevokeObjectURL: vi.fn(),
  mockWriteBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(8)),
}));

mockAddWorksheet.mockReturnValue({ addRow: mockAddRow });

vi.mock('exceljs', () => ({
  Workbook: class MockWorkbook {
    addWorksheet = mockAddWorksheet;
    xlsx = { writeBuffer: mockWriteBuffer };
  },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

vi.mock('@/hooks/useExport', () => ({
  useExport: () => ({ exportToCSV: mockExportToCSV, exportToJSON: mockExportToJSON }),
}));

vi.mock('@/components/ui/FeatureGate', () => ({
  FeatureGate: ({ children }: any) => <div data-testid="feature-gate">{children}</div>,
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
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange, id }: any) => (
    <input
      type="checkbox"
      id={id}
      checked={checked}
      onChange={() => onCheckedChange(!checked)}
      data-testid={`checkbox-${id}`}
    />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select
        data-testid="format-select"
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
      >
        <option value="excel">excel</option>
        <option value="csv">csv</option>
        <option value="json">json</option>
      </select>
      {children}
    </div>
  ),
  SelectTrigger: ({ children }: any) => <div data-testid="select-trigger">{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder || ''}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

import { AnalyticsExportDialog } from '@/components/analytics/AnalyticsExportDialog';
import { toast } from 'sonner';
vi.mock('@/lib/release/clientRowExport', () => ({ CLIENT_ROW_EXPORT_ADMITTED: true }));

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const emptyData = {
  overview: [],
  academic: [],
  attendance: [],
  financial: [],
  students: [],
};

const populatedData = {
  overview: [{ metric: 'students', value: 120 }],
  academic: [],
  attendance: [],
  financial: [],
  students: [],
};

const selectOnlyOverview = (getByTestId: (id: string) => HTMLElement) => {
  fireEvent.click(getByTestId('checkbox-attendance'));
  fireEvent.click(getByTestId('checkbox-financial'));
  fireEvent.click(getByTestId('checkbox-students'));
};

describe('AnalyticsExportDialog', () => {
  beforeEach(() => {
    mockAddRow.mockClear();
    mockAddWorksheet.mockClear();
    mockAnchorClick.mockClear();
    mockCreateObjectURL.mockClear();
    mockExportToCSV.mockClear();
    mockExportToJSON.mockClear();
    mockRevokeObjectURL.mockClear();
    mockWriteBuffer.mockClear();
    (toast.error as ReturnType<typeof vi.fn>).mockClear();
    (toast.success as ReturnType<typeof vi.fn>).mockClear();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: mockCreateObjectURL,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: mockRevokeObjectURL,
    });
    Object.defineProperty(HTMLAnchorElement.prototype, 'click', {
      configurable: true,
      value: mockAnchorClick,
    });
  });

  it('renders FeatureGate wrapper even when closed', () => {
    const { getByTestId } = wrap(
      <AnalyticsExportDialog open={false} onOpenChange={vi.fn()} analyticsData={emptyData} />
    );
    expect(getByTestId('feature-gate')).toBeTruthy();
  });

  it('renders dialog content when open', () => {
    const { getByTestId } = wrap(
      <AnalyticsExportDialog open={true} onOpenChange={vi.fn()} analyticsData={emptyData} />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('renders Export Analytics Report title', () => {
    const { getByText } = wrap(
      <AnalyticsExportDialog open={true} onOpenChange={vi.fn()} analyticsData={emptyData} />
    );
    expect(getByText('Export Analytics Report')).toBeTruthy();
  });

  it('renders Export Format select', () => {
    const { getByText } = wrap(
      <AnalyticsExportDialog open={true} onOpenChange={vi.fn()} analyticsData={emptyData} />
    );
    expect(getByText('Export Format')).toBeTruthy();
  });

  it('renders Select Sections label', () => {
    const { getByText } = wrap(
      <AnalyticsExportDialog open={true} onOpenChange={vi.fn()} analyticsData={emptyData} />
    );
    expect(getByText('Select Sections')).toBeTruthy();
  });

  it('only offers sections backed by the export contract', () => {
    const { getByTestId, queryByTestId } = wrap(
      <AnalyticsExportDialog open={true} onOpenChange={vi.fn()} analyticsData={emptyData} />
    );
    expect(getByTestId('checkbox-overview')).toBeTruthy();
    expect(getByTestId('checkbox-attendance')).toBeTruthy();
    expect(getByTestId('checkbox-financial')).toBeTruthy();
    expect(getByTestId('checkbox-students')).toBeTruthy();
    expect(queryByTestId('checkbox-academic')).toBeNull();
  });

  it('renders Export Report button', () => {
    const { getByText } = wrap(
      <AnalyticsExportDialog open={true} onOpenChange={vi.fn()} analyticsData={emptyData} />
    );
    expect(getByText('Export Report')).toBeTruthy();
  });

  it('does not create a successful empty Excel download', async () => {
    const onOpenChange = vi.fn();
    const { getByText } = wrap(
      <AnalyticsExportDialog open={true} onOpenChange={onOpenChange} analyticsData={emptyData} />
    );

    fireEvent.click(getByText('Export Report'));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        'No verified analytics data is available to export',
      );
    });
    expect(mockWriteBuffer).not.toHaveBeenCalled();
    expect(mockCreateObjectURL).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    const { getByText } = wrap(
      <AnalyticsExportDialog open={true} onOpenChange={onOpenChange} analyticsData={emptyData} />
    );
    fireEvent.click(getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('toggles a section checkbox when clicked', () => {
    const { getByTestId } = wrap(
      <AnalyticsExportDialog open={true} onOpenChange={vi.fn()} analyticsData={emptyData} />
    );
    const checkbox = getByTestId('checkbox-overview') as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    fireEvent.click(checkbox);
    expect(checkbox.checked).toBe(false);
  });

  it('JSON format actually exports a JSON file (not a dead no-op)', async () => {
    const onOpenChange = vi.fn();
    const { getByTestId, getByText } = wrap(
      <AnalyticsExportDialog open={true} onOpenChange={onOpenChange} analyticsData={populatedData} />
    );
    selectOnlyOverview(getByTestId);
    fireEvent.change(getByTestId('format-select'), { target: { value: 'json' } });
    fireEvent.click(getByText('Export Report'));
    await waitFor(() => {
      expect(mockExportToJSON).toHaveBeenCalledTimes(1);
    });
    // JSON branch must not also run the CSV path
    expect(mockExportToCSV).not.toHaveBeenCalled();
    const [rows] = mockExportToJSON.mock.calls[0];
    expect(rows).toEqual([{ section: 'overview', metric: 'students', value: 120 }]);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('preserves a populated Excel export with its tagged data row', async () => {
    const onOpenChange = vi.fn();
    const { getByTestId, getByText } = wrap(
      <AnalyticsExportDialog open={true} onOpenChange={onOpenChange} analyticsData={populatedData} />
    );

    selectOnlyOverview(getByTestId);
    fireEvent.click(getByText('Export Report'));

    await waitFor(() => expect(mockCreateObjectURL).toHaveBeenCalledTimes(1));
    expect(mockAddWorksheet).toHaveBeenCalledWith('overview');
    expect(mockAddRow).toHaveBeenNthCalledWith(1, ['metric', 'value']);
    expect(mockAddRow).toHaveBeenNthCalledWith(2, ['students', 120]);
    expect(mockAnchorClick).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenCalledWith('Excel report exported successfully');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('does not offer the unsupported PDF format', () => {
    const onOpenChange = vi.fn();
    const { getByTestId } = wrap(
      <AnalyticsExportDialog open={true} onOpenChange={onOpenChange} analyticsData={populatedData} />
    );
    expect(getByTestId('format-select').querySelector('option[value="pdf"]')).toBeNull();
  });

  it('CSV format exports CSV only, without JSON or print side-effects', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const { getByTestId, getByText } = wrap(
      <AnalyticsExportDialog open={true} onOpenChange={vi.fn()} analyticsData={populatedData} />
    );
    selectOnlyOverview(getByTestId);
    fireEvent.change(getByTestId('format-select'), { target: { value: 'csv' } });
    fireEvent.click(getByText('Export Report'));
    await waitFor(() => {
      expect(mockExportToCSV).toHaveBeenCalledTimes(1);
    });
    expect(mockExportToJSON).not.toHaveBeenCalled();
    expect(printSpy).not.toHaveBeenCalled();
    printSpy.mockRestore();
  });

  it('blocks a multi-section CSV instead of silently dropping sections', async () => {
    const completeData = {
      ...populatedData,
      attendance: [{ present: 110 }],
      financial: [{ collected: 1000 }],
      students: [{ active: 120 }],
    };
    const { getByTestId, getByText } = wrap(
      <AnalyticsExportDialog open={true} onOpenChange={vi.fn()} analyticsData={completeData} />
    );
    fireEvent.change(getByTestId('format-select'), { target: { value: 'csv' } });
    fireEvent.click(getByText('Export Report'));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(
      'CSV supports one section at a time. Select one section or use Excel/JSON.',
    ));
    expect(mockExportToCSV).not.toHaveBeenCalled();
  });

  it('blocks an incomplete selected report instead of omitting empty sections', async () => {
    const { getByText } = wrap(
      <AnalyticsExportDialog open={true} onOpenChange={vi.fn()} analyticsData={populatedData} />
    );
    fireEvent.click(getByText('Export Report'));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(
      'Cannot export an incomplete report. No verified data for: attendance, financial, students',
    ));
    expect(mockWriteBuffer).not.toHaveBeenCalled();
  });
});
