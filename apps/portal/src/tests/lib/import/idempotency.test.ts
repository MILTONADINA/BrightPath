/**
 * Tests for lib/import/idempotency.ts
 *
 * Tests checkStudentExists, checkStaffExists, generateErrorsCsv, downloadErrorsCsv.
 */

import { buildCsv, parseCsvRows } from '@/lib/csv/serializeCsv';
import { describe, it, expect, vi, beforeEach } from 'vitest';

// ---------- mocks ----------

const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: mockGet,
    post: vi.fn(),
  },
}));

// DOM download mocks
const mockLink = {
  href: '',
  download: '',
  style: { visibility: '' },
  click: vi.fn(),
  setAttribute: vi.fn((attr: string, value: string) => {
    if (attr === 'href') mockLink.href = value;
    if (attr === 'download') mockLink.download = value;
  }),
};

Object.defineProperty(global, 'URL', {
  value: { createObjectURL: vi.fn(() => 'blob:id-url'), revokeObjectURL: vi.fn() },
  writable: true,
  configurable: true,
});

vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
  if (tag === 'a') return mockLink as unknown as HTMLAnchorElement;
  return document.createElement(tag);
});
vi.spyOn(document.body, 'appendChild').mockImplementation((el) => el);
vi.spyOn(document.body, 'removeChild').mockImplementation((el) => el);

import {
  checkStudentExists,
  checkStaffExists,
  generateErrorsCsv,
  downloadErrorsCsv,
} from '@/lib/import/idempotency';

describe('lib/import/idempotency.ts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLink.href = '';
    mockLink.download = '';
  });

  // ===== checkStudentExists =====
  describe('checkStudentExists', () => {
    it('returns { exists: true, id } when API finds student', async () => {
      mockGet.mockResolvedValue({ data: { exists: true, id: 'stu-123' } });
      const result = await checkStudentExists('ADM001', 'tenant-1');
      expect(result).toEqual({ exists: true, id: 'stu-123' });
    });

    it('returns { exists: false } when API returns null data', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await checkStudentExists('ADM999', 'tenant-1');
      expect(result).toEqual({ exists: false });
    });

    it('returns { exists: false } on 404 error', async () => {
      mockGet.mockRejectedValue({ response: { status: 404 } });
      const result = await checkStudentExists('ADM-NOT-FOUND', 'tenant-1');
      expect(result).toEqual({ exists: false });
    });

    it('re-throws non-404 errors', async () => {
      mockGet.mockRejectedValue({ response: { status: 500 }, message: 'server error' });
      await expect(checkStudentExists('ADM001', 'tenant-1')).rejects.toMatchObject({
        response: { status: 500 },
      });
    });

    it('sends admissionNumber and tenantId as params', async () => {
      mockGet.mockResolvedValue({ data: { exists: false } });
      await checkStudentExists('ADM042', 'tenant-99');
      expect(mockGet).toHaveBeenCalledWith('/import/check-student', {
        params: { admissionNumber: 'ADM042', tenantId: 'tenant-99' },
      });
    });
  });

  // ===== checkStaffExists =====
  describe('checkStaffExists', () => {
    it('returns { exists: true, id } on success', async () => {
      mockGet.mockResolvedValue({ data: { exists: true, id: 'staff-55' } });
      const result = await checkStaffExists('teacher@school.com', 'EMP001');
      expect(result).toEqual({ exists: true, id: 'staff-55' });
    });

    it('returns { exists: false } when both email and employeeNumber are absent', async () => {
      const result = await checkStaffExists('', undefined);
      expect(result).toEqual({ exists: false });
      expect(mockGet).not.toHaveBeenCalled();
    });

    it('returns { exists: false } on 404', async () => {
      mockGet.mockRejectedValue({ response: { status: 404 } });
      const result = await checkStaffExists('missing@school.com');
      expect(result).toEqual({ exists: false });
    });

    it('re-throws non-404 errors', async () => {
      mockGet.mockRejectedValue({ response: { status: 503 } });
      await expect(checkStaffExists('a@b.com')).rejects.toMatchObject({
        response: { status: 503 },
      });
    });

    it('returns { exists: false } when API returns null data', async () => {
      mockGet.mockResolvedValue({ data: null });
      const result = await checkStaffExists('teacher@school.com');
      expect(result).toEqual({ exists: false });
    });

    it('sends email and employeeNumber as params', async () => {
      mockGet.mockResolvedValue({ data: { exists: false } });
      await checkStaffExists('emp@school.com', 'E100');
      expect(mockGet).toHaveBeenCalledWith('/import/check-staff', {
        params: { email: 'emp@school.com', employeeNumber: 'E100' },
      });
    });
  });

  // ===== generateErrorsCsv =====
  describe('generateErrorsCsv', () => {
    const headers = ['name', 'email', 'admission_number'];
    const rows = [
      { name: 'Alice', email: 'alice@test.com', admission_number: 'ADM001' },
      { name: 'Bob', email: 'bob@test.com', admission_number: 'ADM002' },
    ];

    it('produces a CSV string with correct headers', () => {
      const errors = [{ row: 0, error: 'Duplicate admission number' }];
      const csv = generateErrorsCsv(headers, rows, errors);
      expect(csv).toContain('name,email,admission_number,Error Reason');
    });

    it('includes error reason in output row', () => {
      const errors = [{ row: 1, error: 'Invalid email' }];
      const csv = generateErrorsCsv(headers, rows, errors);
      expect(csv).toContain('Invalid email');
    });

    it('returns only the header row when no errors', () => {
      const csv = generateErrorsCsv(headers, rows, []);
      const lines = csv.split('\n').filter(Boolean);
      expect(lines).toHaveLength(1); // header only
    });

    it('produces one data row per error', () => {
      const errors = [
        { row: 0, error: 'Error A' },
        { row: 1, error: 'Error B' },
      ];
      const csv = generateErrorsCsv(headers, rows, errors);
      const lines = csv.split('\n').filter(Boolean);
      expect(lines).toHaveLength(3); // header + 2 data rows
    });

    it('wraps values containing commas in double quotes', () => {
      const rowsWithComma = [{ name: 'Alice, Jr.', email: 'a@b.com', admission_number: 'ADM001' }];
      const errors = [{ row: 0, error: 'some error' }];
      const csv = generateErrorsCsv(headers, rowsWithComma, errors);
      expect(csv).toContain('"Alice, Jr."');
    });

    it('handles rows that have missing data gracefully', () => {
      const sparseRows = [{}];
      const errors = [{ row: 0, error: 'Missing data' }];
      expect(() => generateErrorsCsv(headers, sparseRows, errors)).not.toThrow();
    });
  });

  // ===== downloadErrorsCsv =====
  describe('downloadErrorsCsv', () => {
    it('creates a link element and clicks it', () => {
      downloadErrorsCsv(
        buildCsv(parseCsvRows('header\nrow1,val1'), { lineEnding: '\n' }),
        'errors.csv'
      );
      expect(mockLink.click).toHaveBeenCalled();
    });

    it('sets download filename correctly', () => {
      downloadErrorsCsv(
        buildCsv([['header'], ['row']], { lineEnding: '\n' }),
        'import-errors-2024.csv'
      );
      expect(mockLink.download).toBe('import-errors-2024.csv');
    });

    it('uses default filename when not provided', () => {
      downloadErrorsCsv('csv data');
      expect(mockLink.download).toBe('import-errors.csv');
    });

    it('creates object URL from blob', () => {
      downloadErrorsCsv(buildCsv([['data']]), 'test.csv');
      expect(URL.createObjectURL).toHaveBeenCalled();
    });
  });
});
