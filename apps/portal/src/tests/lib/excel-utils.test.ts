/**
 * Tests for lib/excel-utils.ts
 *
 * Tests downloadWorkbook, exportToExcel, exportAOAToExcel,
 * readExcelFile, createWorkbook.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---------- mocks ----------

// Use vi.hoisted to create mock objects that can be referenced in vi.mock factories
const mocks = vi.hoisted(() => {
  const mockRow = { font: {} as Record<string, unknown>, fill: {} as Record<string, unknown> };
  const mockWorksheet = {
    addRow: vi.fn((_values?: unknown) => mockRow),
    getRow: vi.fn(() => mockRow),
    columns: [{ width: 15 }, { width: 15 }, { width: 15 }],
    eachRow: vi.fn(),
    name: 'Sheet1',
  };
  const mockWorkbookInstance = {
    addWorksheet: vi.fn(() => mockWorksheet),
    worksheets: [mockWorksheet],
    xlsx: {
      writeBuffer: vi.fn(() => Promise.resolve(new ArrayBuffer(8))),
      load: vi.fn(() => Promise.resolve()),
    },
  };
  // Use a regular function (not arrow) so `new MockWorkbook()` works
  function MockWorkbook(this: typeof mockWorkbookInstance) {
    return mockWorkbookInstance;
  }
  const mockLink = { href: '', download: '', click: vi.fn(), style: {} };
  return { mockRow, mockWorksheet, mockWorkbookInstance, MockWorkbook, mockLink };
});

vi.mock('exceljs', () => ({ Workbook: mocks.MockWorkbook }));

// URL / DOM globals
Object.defineProperty(global, 'URL', {
  value: { createObjectURL: vi.fn(() => 'blob:mock-url'), revokeObjectURL: vi.fn() },
  writable: true,
  configurable: true,
});

vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
  if (tag === 'a') return mocks.mockLink as unknown as HTMLAnchorElement;
  return document.createElement(tag);
});
vi.spyOn(document.body, 'appendChild').mockImplementation((el) => el);
vi.spyOn(document.body, 'removeChild').mockImplementation((el) => el);

import { downloadWorkbook, exportToExcel, exportAOAToExcel, createWorkbook } from '@/lib/excel-utils';

describe('lib/excel-utils.ts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.mockLink.href = '';
    mocks.mockLink.download = '';
    mocks.mockRow.font = {};
    mocks.mockRow.fill = {};
    // Restore after clearAllMocks
    mocks.mockWorksheet.addRow.mockReturnValue(mocks.mockRow);
    mocks.mockWorksheet.getRow.mockReturnValue(mocks.mockRow);
    mocks.mockWorkbookInstance.addWorksheet.mockReturnValue(mocks.mockWorksheet);
    mocks.mockWorkbookInstance.xlsx.writeBuffer.mockResolvedValue(new ArrayBuffer(8));
    (URL.createObjectURL as ReturnType<typeof vi.fn>).mockReturnValue('blob:mock-url');
  });

  // ===== downloadWorkbook =====
  describe('downloadWorkbook', () => {
    it('writes buffer, creates blob URL, sets link href and download, clicks', async () => {
      const wb = mocks.mockWorkbookInstance as unknown as import('exceljs').Workbook;
      await downloadWorkbook(wb, 'test-file');
      expect(mocks.mockWorkbookInstance.xlsx.writeBuffer).toHaveBeenCalled();
      expect(URL.createObjectURL).toHaveBeenCalled();
      expect(mocks.mockLink.click).toHaveBeenCalled();
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
    });

    it('appends .xlsx extension when missing', async () => {
      const wb = mocks.mockWorkbookInstance as unknown as import('exceljs').Workbook;
      await downloadWorkbook(wb, 'myfile');
      expect(mocks.mockLink.download).toBe('myfile.xlsx');
    });

    it('does not double-append .xlsx extension', async () => {
      const wb = mocks.mockWorkbookInstance as unknown as import('exceljs').Workbook;
      await downloadWorkbook(wb, 'myfile.xlsx');
      expect(mocks.mockLink.download).toBe('myfile.xlsx');
    });
  });

  // ===== exportToExcel =====
  describe('exportToExcel', () => {
    it('throws when data is empty', async () => {
      await expect(exportToExcel([], 'test', 'Sheet1')).rejects.toThrow('No data to export');
    });

    it('throws when data is null/undefined', async () => {
      await expect(exportToExcel(null as unknown as [], 'test')).rejects.toThrow();
    });

    it('creates worksheet and adds header + data rows', async () => {
      const data = [{ name: 'Alice', age: 30 }, { name: 'Bob', age: 25 }];
      await exportToExcel(data, 'export');
      expect(mocks.mockWorkbookInstance.addWorksheet).toHaveBeenCalledWith('Sheet1');
      expect(mocks.mockWorksheet.addRow.mock.calls.length).toBeGreaterThanOrEqual(3);
    });

    it('uses custom sheetName when provided', async () => {
      const data = [{ id: 1 }];
      await exportToExcel(data, 'out', 'CustomSheet');
      expect(mocks.mockWorkbookInstance.addWorksheet).toHaveBeenCalledWith('CustomSheet');
    });

    it('applies bold font to header row', async () => {
      const data = [{ col: 'val' }];
      await exportToExcel(data, 'test');
      expect(mocks.mockWorksheet.getRow).toHaveBeenCalledWith(1);
      expect(mocks.mockRow.font).toEqual({ bold: true });
    });

    it('triggers file download', async () => {
      const data = [{ x: 1 }];
      await exportToExcel(data, 'dl-test');
      expect(mocks.mockLink.click).toHaveBeenCalled();
    });

    it('neutralizes formula-injection cells but leaves numbers untouched', async () => {
      const data = [{ name: '=1+1', plus: '+CMD', minus: '-2', at: '@X', age: 30 }];
      await exportToExcel(data, 'inj');
      // First addRow call is the header; the data row is a later call.
      const dataRow = mocks.mockWorksheet.addRow.mock.lastCall?.[0];
      expect(dataRow).toEqual(["'=1+1", "'+CMD", "'-2", "'@X", 30]);
    });
  });

  // ===== exportAOAToExcel =====
  describe('exportAOAToExcel', () => {
    it('adds all rows including header', async () => {
      const data = [['Name', 'Score'], ['Alice', 95], ['Bob', 88]];
      await exportAOAToExcel(data, 'aoa-test');
      expect(mocks.mockWorksheet.addRow.mock.calls.length).toBe(3);
    });

    it('bolds header row when data is non-empty', async () => {
      const data = [['Col1', 'Col2']];
      await exportAOAToExcel(data, 'hdr-test');
      expect(mocks.mockWorksheet.getRow).toHaveBeenCalledWith(1);
      expect(mocks.mockRow.font).toEqual({ bold: true });
    });

    it('handles empty data array without error', async () => {
      await expect(exportAOAToExcel([], 'empty')).resolves.not.toThrow();
    });

    it('triggers download', async () => {
      await exportAOAToExcel([['a', 'b']], 'dl');
      expect(mocks.mockLink.click).toHaveBeenCalled();
    });

    it('neutralizes formula-injection cells but leaves a number untouched', async () => {
      await exportAOAToExcel([['Header'], ['=1+1', '\tTAB', 7]], 'inj-aoa');
      const dataRow = mocks.mockWorksheet.addRow.mock.lastCall?.[0];
      expect(dataRow).toEqual(["'=1+1", "'\tTAB", 7]);
    });
  });

  // ===== createWorkbook =====
  describe('createWorkbook', () => {
    it('returns a Workbook instance', async () => {
      const wb = await createWorkbook();
      expect(wb).toBeDefined();
    });
  });
});
