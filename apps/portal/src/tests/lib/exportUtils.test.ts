/**
 * Tests for lib/exportUtils.ts
 *
 * Tests exportToExcel (throws on empty data), exportInvoices,
 * exportPayments, exportFeeProfiles, exportGrades, exportStudentReport.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---------- hoisted mocks ----------

const mocks = vi.hoisted(() => {
  const mockRow = { font: {} as Record<string, unknown>, fill: {} as Record<string, unknown> };
  const mockWorksheet = {
    addRow: vi.fn((_values?: unknown) => mockRow),
    getRow: vi.fn(() => mockRow),
    columns: [{ width: 15 }, { width: 15 }, { width: 15 }, { width: 15 }, { width: 15 }],
  };
  const mockWorkbookInstance = {
    addWorksheet: vi.fn(() => mockWorksheet),
    xlsx: { writeBuffer: vi.fn(() => Promise.resolve(new ArrayBuffer(8))) },
  };
  function MockWorkbook(this: typeof mockWorkbookInstance) {
    return mockWorkbookInstance;
  }
  const mockLink = { href: '', download: '', click: vi.fn(), style: {} };
  return { mockRow, mockWorksheet, mockWorkbookInstance, MockWorkbook, mockLink };
});

vi.mock('exceljs', () => ({ Workbook: mocks.MockWorkbook }));

vi.mock('date-fns', () => ({
  format: vi.fn((_date: Date, fmt: string) => {
    if (fmt === 'yyyy-MM-dd') return '2024-01-15';
    if (fmt === 'yyyy-MM-dd_HHmmss') return '2024-01-15_120000';
    if (fmt === 'yyyy-MM-dd HH:mm') return '2024-01-15 12:00';
    return '2024-01-15';
  }),
}));

Object.defineProperty(global, 'URL', {
  value: { createObjectURL: vi.fn(() => 'blob:url'), revokeObjectURL: vi.fn() },
  writable: true,
  configurable: true,
});

vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
  if (tag === 'a') return mocks.mockLink as unknown as HTMLAnchorElement;
  return document.createElement(tag);
});
vi.spyOn(document.body, 'appendChild').mockImplementation((el) => el);
vi.spyOn(document.body, 'removeChild').mockImplementation((el) => el);

import {
  exportToExcel,
  exportInvoices,
  exportPayments,
  exportFeeProfiles,
  exportGrades,
  exportAssessmentGrades,
  exportStudentReport,
} from '@/lib/exportUtils';

describe('lib/exportUtils.ts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.mockLink.href = '';
    mocks.mockLink.download = '';
    mocks.mockRow.font = {};
    mocks.mockRow.fill = {};
    mocks.mockWorksheet.addRow.mockReturnValue(mocks.mockRow);
    mocks.mockWorksheet.getRow.mockReturnValue(mocks.mockRow);
    mocks.mockWorkbookInstance.addWorksheet.mockReturnValue(mocks.mockWorksheet);
    mocks.mockWorkbookInstance.xlsx.writeBuffer.mockResolvedValue(new ArrayBuffer(8));
    (URL.createObjectURL as ReturnType<typeof vi.fn>).mockReturnValue('blob:url');
  });

  // ===== exportToExcel =====
  describe('exportToExcel', () => {
    it('throws when data array is empty', async () => {
      await expect(exportToExcel([], 'out')).rejects.toThrow('No data to export');
    });

    it('throws when data is null', async () => {
      await expect(exportToExcel(null as unknown as [], 'out')).rejects.toThrow();
    });

    it('creates worksheet with provided sheetName', async () => {
      await exportToExcel([{ col: 'val' }], 'test', 'MySheet');
      expect(mocks.mockWorkbookInstance.addWorksheet).toHaveBeenCalledWith('MySheet');
    });

    it('defaults sheetName to Sheet1', async () => {
      await exportToExcel([{ col: 'val' }], 'test');
      expect(mocks.mockWorkbookInstance.addWorksheet).toHaveBeenCalledWith('Sheet1');
    });

    it('adds header row and data rows', async () => {
      const data = [{ a: 1, b: 2 }, { a: 3, b: 4 }];
      await exportToExcel(data, 'test');
      expect(mocks.mockWorksheet.addRow.mock.calls.length).toBe(3);
    });

    it('triggers download by clicking link', async () => {
      await exportToExcel([{ x: 'y' }], 'filename');
      expect(mocks.mockLink.click).toHaveBeenCalled();
    });

    it('appends timestamp to filename', async () => {
      await exportToExcel([{ x: 'y' }], 'myexport');
      expect(mocks.mockLink.download).toContain('myexport');
      expect(mocks.mockLink.download).toContain('.xlsx');
    });
  });

  // ===== exportInvoices =====
  describe('exportInvoices', () => {
    const mockInvoices = [
      {
        invoice_number: 'INV-001',
        students: {
          first_name: 'Alice',
          last_name: 'Wanjiru',
          admission_number: 'ADM001',
        },
        terms: { name: 'Term 1 2024' },
        total_amount: 15000,
        paid_amount: 10000,
        status: 'partial',
        due_date: '2024-03-31',
        created_at: '2024-01-01',
        notes: 'Partial payment',
      },
    ];

    it('exports invoices without throwing', async () => {
      await expect(exportInvoices(mockInvoices)).resolves.not.toThrow();
    });

    it('maps invoice fields correctly (computed Balance)', async () => {
      await exportInvoices(mockInvoices);
      const addRowCalls = mocks.mockWorksheet.addRow.mock.calls;
      const headerRow = addRowCalls[0][0] as string[];
      expect(headerRow).toContain('Invoice Number');
      expect(headerRow).toContain('Balance');
      expect(headerRow).not.toContain('Guardian Name');
      expect(headerRow).not.toContain('Guardian Phone');
      const studentNameIndex = headerRow.indexOf('Student Name');
      expect((addRowCalls[1][0] as unknown[])[studentNameIndex]).toBe('Alice Wanjiru');
    });

    it('handles invoices with missing optional fields', async () => {
      const minimal = [{ invoice_number: 'INV-002', total_amount: 5000, status: 'unpaid', created_at: '2024-01-01' }];
      await expect(exportInvoices(minimal)).resolves.not.toThrow();
    });

    it('downloads the file', async () => {
      await exportInvoices(mockInvoices);
      expect(mocks.mockLink.click).toHaveBeenCalled();
    });
  });

  // ===== exportPayments =====
  describe('exportPayments', () => {
    const mockPayments = [
      {
        payment_reference: 'PAY-001',
        invoices: {
          invoice_number: 'INV-001',
          students: { profiles: { full_name: 'Alice' }, admission_number: 'ADM001' },
        },
        amount: 5000,
        method: 'mpesa',
        status: 'completed',
        transaction_id: 'TXN123',
        paid_at: '2024-01-15T10:00:00Z',
        created_at: '2024-01-15T10:00:00Z',
        notes: '',
      },
    ];

    it('exports payments without throwing', async () => {
      await expect(exportPayments(mockPayments)).resolves.not.toThrow();
    });

    it('maps payment fields correctly', async () => {
      await exportPayments(mockPayments);
      const headerRow = mocks.mockWorksheet.addRow.mock.calls[0][0] as string[];
      expect(headerRow).toContain('Payment Reference');
      expect(headerRow).toContain('Amount');
      expect(headerRow).toContain('Method');
    });

    it('uses created_at when paid_at is missing', async () => {
      const p = [{ ...mockPayments[0], paid_at: undefined }];
      await expect(exportPayments(p)).resolves.not.toThrow();
    });

    it('downloads the file', async () => {
      await exportPayments(mockPayments);
      expect(mocks.mockLink.click).toHaveBeenCalled();
    });
  });

  // ===== exportFeeProfiles =====
  describe('exportFeeProfiles', () => {
    const mockProfiles = [
      {
        name: 'Tuition Fee',
        description: 'Main tuition',
        amount: 20000,
        is_mandatory: true,
        grade_level_id: 'grade-5',
        grade_levels: { name: 'Grade 5' },
        billing_frequency: 'per_term',
        created_at: '2024-01-01',
      },
    ];

    it('exports fee profiles without throwing', async () => {
      await expect(exportFeeProfiles(mockProfiles)).resolves.not.toThrow();
    });

    it('maps Mandatory/Optional correctly', async () => {
      await exportFeeProfiles(mockProfiles);
      const dataRow = mocks.mockWorksheet.addRow.mock.calls[1][0] as unknown[];
      expect(dataRow).toContain('Mandatory');
    });

    it('handles optional profile (is_mandatory=false)', async () => {
      const optional = [{ ...mockProfiles[0], is_mandatory: false }];
      await exportFeeProfiles(optional);
      const dataRow = mocks.mockWorksheet.addRow.mock.calls[1][0] as unknown[];
      expect(dataRow).toContain('Optional');
    });

    it('falls back to "All grades" when no grade level is selected', async () => {
      const p = [{ ...mockProfiles[0], grade_level_id: null, grade_levels: null }];
      await exportFeeProfiles(p);
      const dataRow = mocks.mockWorksheet.addRow.mock.calls[1][0] as unknown[];
      expect(dataRow).toContain('All grades');
    });
  });

  // ===== exportGrades =====
  describe('exportGrades', () => {
    const mockGrades = [
      {
        students: { admission_number: 'ADM001', first_name: 'Alice', last_name: 'Kamau' },
        assessments: {
          id: 'assessment-1', tenant_id: 'tenant-1',
          subjects: { name: 'Mathematics', code: 'MATH101' },
          name: 'Mid-Term',
          type: 'exam',
          max_marks: 100,
          weight: 40,
          status: 'released',
          created_at: '2024-01-01', updated_at: '2024-01-01',
          terms: { name: 'Term 1' },
        },
        marks_obtained: '85.00',
        max_marks: '100.00',
        letter_grade: 'A',
        remarks: 'Excellent',
        entered_at: '2024-02-20',
      },
    ];

    it('exports grades without throwing', async () => {
      await expect(exportGrades(mockGrades)).resolves.not.toThrow();
    });

    it('computes Percentage correctly', async () => {
      await exportGrades(mockGrades);
      const dataRow = mocks.mockWorksheet.addRow.mock.calls[1][0] as unknown[];
      expect(dataRow).toContain('85.00');
    });

    it('includes assessmentName in filename when provided', async () => {
      await exportGrades(mockGrades, 'Mid Term Exam');
      expect(mocks.mockLink.download).toContain('mid_term_exam');
    });

    it('uses "grades" as filename when no assessmentName', async () => {
      await exportGrades(mockGrades);
      expect(mocks.mockLink.download).toContain('grades');
    });

    it('numbers rows starting from 1', async () => {
      await exportGrades(mockGrades);
      const dataRow = mocks.mockWorksheet.addRow.mock.calls[1][0] as unknown[];
      expect(dataRow[0]).toBe(1);
    });
  });

  describe('exportAssessmentGrades', () => {
    const assessment = {
      id: 'assessment-1', tenant_id: 'tenant-1', name: 'Mid-Term', type: 'exam' as const,
      weight: 40, max_marks: 100, status: 'released' as const,
      created_at: '2024-01-01', updated_at: '2024-01-01',
      subjects: { name: 'Mathematics', code: 'MATH101' },
      classes: { name: 'Form 2A' }, terms: { name: 'Term 1' }, date: '2024-02-20',
    };
    const rows = [{
      students: { admission_number: 'ADM001', first_name: 'Alice', last_name: 'Kamau' },
      marks_obtained: '85.00', max_marks: '100.00', letter_grade: 'A', remarks: 'Excellent',
    }];

    it('writes the canonical teacher fixture values into workbook cells', async () => {
      await exportAssessmentGrades(rows, assessment, {
        count: 1, average: 85, highest: 85, lowest: 85, passRate: 100,
      });
      expect(mocks.mockWorksheet.addRow.mock.calls[0][0]).toEqual([
        'No.', 'Admission Number', 'Student Name', 'Score', 'Total Marks', 'Percentage', 'Grade', 'Remarks',
      ]);
      expect(mocks.mockWorksheet.addRow.mock.calls[1][0]).toEqual([
        1, 'ADM001', 'Alice Kamau', 85, 100, '85.00', 'A', 'Excellent',
      ]);
    });
  });

  // ===== exportStudentReport =====
  describe('exportStudentReport', () => {
    const mockStudentGrades = [
      {
        subjects: { name: 'Science', code: 'SCI101' },
        assessments: {
          name: 'Final Exam',
          type: 'exam',
          max_marks: 100,
          terms: { name: 'Term 2' },
          date: '2024-06-15',
        },
        marks_obtained: '90.00',
        max_marks: '100.00',
        letter_grade: 'A',
        remarks: 'Outstanding',
      },
    ];

    it('exports student report without throwing', async () => {
      await expect(exportStudentReport('Alice Wanjiru', mockStudentGrades)).resolves.not.toThrow();
    });

    it('uses student name in filename', async () => {
      await exportStudentReport('John Doe', mockStudentGrades);
      expect(mocks.mockLink.download).toContain('john_doe');
    });

    it('creates Report Card worksheet', async () => {
      await exportStudentReport('Student Name', mockStudentGrades);
      expect(mocks.mockWorkbookInstance.addWorksheet).toHaveBeenCalledWith('Report Card');
    });

    it('writes the canonical student fixture values into workbook cells', async () => {
      await exportStudentReport('Student Name', mockStudentGrades);
      expect(mocks.mockWorksheet.addRow.mock.calls[1][0]).toEqual([
        'Science', 'SCI101', 'Final Exam', 'exam', 90, 100, '90.00', 'A', 'Outstanding', 'Term 2', '2024-01-15',
      ]);
    });

    it('rejects grades with missing canonical relations', async () => {
      await expect(exportStudentReport('Test Student', [{ score: 70 }])).rejects.toThrow(/grade export row/i);
    });
  });
});
