/**
 * Tests for lib/templates/csv-templates.ts
 *
 * These functions use ExcelJS and trigger DOM-based file download.
 * We mock ExcelJS and DOM APIs so no actual files are written.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

// ── Mock ExcelJS ───────────────────────────────────────────────────────────

const mockAddRow = vi.fn();
const mockAddWorksheet = vi.fn(() => ({
  addRow: mockAddRow,
}));
const mockWriteBuffer = vi.fn().mockResolvedValue(new Uint8Array([1, 2, 3]).buffer);

class MockWorkbook {
  addWorksheet = mockAddWorksheet;
  xlsx = { writeBuffer: mockWriteBuffer };
}

vi.mock('exceljs', () => ({
  default: MockWorkbook,
  Workbook: MockWorkbook,
}));

// ── Mock DOM download APIs ─────────────────────────────────────────────────

const mockClick = vi.fn();
const mockAppendChild = vi.fn();
const mockRemoveChild = vi.fn();
const mockRevokeObjectURL = vi.fn();
const mockCreateObjectURL = vi.fn(() => 'blob:fake-url');
const mockCreateElement = vi.fn(() => ({
  href: '',
  download: '',
  click: mockClick,
}));

Object.defineProperty(global, 'URL', {
  value: { createObjectURL: mockCreateObjectURL, revokeObjectURL: mockRevokeObjectURL },
  writable: true,
});

Object.defineProperty(global, 'Blob', {
  value: class MockBlob {
    constructor(public parts: unknown[], public opts: unknown) {}
  },
  writable: true,
});

import {
  downloadStudentsTemplate,
  downloadStaffTemplate,
  downloadClassesTemplate,
  downloadFeesTemplate,
} from '@/lib/templates/csv-templates';

describe('downloadStudentsTemplate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Override document methods for download simulation
    document.createElement = mockCreateElement as unknown as typeof document.createElement;
    document.body.appendChild = mockAppendChild;
    document.body.removeChild = mockRemoveChild;
  });

  it('calls addWorksheet with "Students" and "Instructions"', async () => {
    await downloadStudentsTemplate();
    const sheetNames = mockAddWorksheet.mock.calls.map((c: unknown[]) => c[0]);
    expect(sheetNames).toContain('Students');
    expect(sheetNames).toContain('Instructions');
  });

  it('adds header row and data rows to Students sheet', async () => {
    await downloadStudentsTemplate();
    // First call to addRow on the first worksheet is the header row
    expect(mockAddRow).toHaveBeenCalled();
    // Check that admission_number appears in the header
    const headerRow = mockAddRow.mock.calls[0][0];
    expect(headerRow).toContain('admission_number');
  });

  it('writes the buffer and triggers download', async () => {
    await downloadStudentsTemplate();
    expect(mockWriteBuffer).toHaveBeenCalled();
    expect(mockCreateObjectURL).toHaveBeenCalled();
    expect(mockClick).toHaveBeenCalled();
  });

  it('sets the correct download filename', async () => {
    const fakeLink = { href: '', download: '', click: mockClick };
    mockCreateElement.mockReturnValue(fakeLink);
    await downloadStudentsTemplate();
    expect(fakeLink.download).toBe('Students_Import_Template.xlsx');
  });

  it('revokes the object URL after download', async () => {
    await downloadStudentsTemplate();
    expect(mockRevokeObjectURL).toHaveBeenCalledWith('blob:fake-url');
  });
});

describe('downloadStaffTemplate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.createElement = mockCreateElement as unknown as typeof document.createElement;
    document.body.appendChild = mockAppendChild;
    document.body.removeChild = mockRemoveChild;
  });

  it('creates Staff and Instructions worksheets', async () => {
    await downloadStaffTemplate();
    const sheetNames = mockAddWorksheet.mock.calls.map((c: unknown[]) => c[0]);
    expect(sheetNames).toContain('Staff');
    expect(sheetNames).toContain('Instructions');
  });

  it('sets Staff_Import_Template.xlsx filename', async () => {
    const fakeLink = { href: '', download: '', click: mockClick };
    mockCreateElement.mockReturnValue(fakeLink);
    await downloadStaffTemplate();
    expect(fakeLink.download).toBe('Staff_Import_Template.xlsx');
  });

  it('header row contains full_name and role', async () => {
    await downloadStaffTemplate();
    const headerRow = mockAddRow.mock.calls[0][0];
    expect(headerRow).toContain('full_name');
    expect(headerRow).toContain('role');
  });
});

describe('downloadClassesTemplate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.createElement = mockCreateElement as unknown as typeof document.createElement;
    document.body.appendChild = mockAppendChild;
    document.body.removeChild = mockRemoveChild;
  });

  it('creates Classes and Instructions worksheets', async () => {
    await downloadClassesTemplate();
    const sheetNames = mockAddWorksheet.mock.calls.map((c: unknown[]) => c[0]);
    expect(sheetNames).toContain('Classes');
    expect(sheetNames).toContain('Instructions');
  });

  it('sets Classes_Import_Template.xlsx filename', async () => {
    const fakeLink = { href: '', download: '', click: mockClick };
    mockCreateElement.mockReturnValue(fakeLink);
    await downloadClassesTemplate();
    expect(fakeLink.download).toBe('Classes_Import_Template.xlsx');
  });

  it('header row contains program_name and section_name', async () => {
    await downloadClassesTemplate();
    const headerRow = mockAddRow.mock.calls[0][0];
    expect(headerRow).toContain('program_name');
    expect(headerRow).toContain('section_name');
  });
});

describe('downloadFeesTemplate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.createElement = mockCreateElement as unknown as typeof document.createElement;
    document.body.appendChild = mockAppendChild;
    document.body.removeChild = mockRemoveChild;
  });

  it('creates Fee Structures and Instructions worksheets', async () => {
    await downloadFeesTemplate();
    const sheetNames = mockAddWorksheet.mock.calls.map((c: unknown[]) => c[0]);
    expect(sheetNames).toContain('Fee Structures');
    expect(sheetNames).toContain('Instructions');
  });

  it('sets Fee_Structures_Template.xlsx filename', async () => {
    const fakeLink = { href: '', download: '', click: mockClick };
    mockCreateElement.mockReturnValue(fakeLink);
    await downloadFeesTemplate();
    expect(fakeLink.download).toBe('Fee_Structures_Template.xlsx');
  });

  it('header row contains fee_name, amount, category', async () => {
    await downloadFeesTemplate();
    const headerRow = mockAddRow.mock.calls[0][0];
    expect(headerRow).toContain('fee_name');
    expect(headerRow).toContain('amount');
    expect(headerRow).toContain('category');
  });
});
