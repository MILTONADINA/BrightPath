/**
 * Tests for useExport hook
 *
 * Tests exportStudents, exportGrades, exportToCSV, exportToJSON
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createCsvBlob } from '@/lib/exports/portal-export';

// ---------- mocks ----------

const mockGet = vi.fn();

vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user1', tenant_id: 'tenant1', school_id: 'school1' },
  }),
}));

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
  }),
}));

// DOM helpers
function setupDOM() {
  const links: HTMLAnchorElement[] = [];
  const origCreateElement = document.createElement.bind(document);

  vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    if (tag === 'a') {
      const link = {
        href: '',
        download: '',
        style: { visibility: '' },
        setAttribute: vi.fn((name: string, value: string) => {
          (link as Record<string, unknown>)[name] = value;
        }),
        click: vi.fn(),
      };
      links.push(link as unknown as HTMLAnchorElement);
      return link as unknown as HTMLAnchorElement;
    }
    return origCreateElement(tag);
  });

  vi.spyOn(document.body, 'appendChild').mockImplementation((node: Node) => node);
  vi.spyOn(document.body, 'removeChild').mockImplementation((node: Node) => node);

  const revokeObjectURL = vi.fn();
  const createObjectURL = vi.fn().mockReturnValue('blob:test');
  global.URL.createObjectURL = createObjectURL;
  global.URL.revokeObjectURL = revokeObjectURL;

  return { links, createObjectURL, revokeObjectURL };
}

import { useExport } from '@/hooks/useExport';

describe('useExport', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.restoreAllMocks();
  });

  describe('exportStudents', () => {
    it('should download CSV via backend', async () => {
      const { links } = setupDOM();
      mockGet.mockResolvedValue({ data: createCsvBlob([['csv-blob-data']]) });

      const { result } = renderHook(() => useExport());
      await result.current.exportStudents('csv');

      expect(mockGet).toHaveBeenCalledWith(
        expect.stringContaining('/export/students/csv'),
        { responseType: 'blob' }
      );
      expect(links[0].click).toHaveBeenCalled();
      expect(mockToastSuccess).toHaveBeenCalledWith('Export successful');
    });

    it('should download Excel via backend', async () => {
      setupDOM();
      mockGet.mockResolvedValue({ data: 'excel-blob' });

      const { result } = renderHook(() => useExport());
      await result.current.exportStudents('excel');

      expect(mockGet).toHaveBeenCalledWith(
        expect.stringContaining('/export/students/excel'),
        { responseType: 'blob' }
      );
    });

    it('should show error on failure', async () => {
      setupDOM();
      mockGet.mockRejectedValue(new Error('Network error'));

      const { result } = renderHook(() => useExport());
      await expect(result.current.exportStudents('csv')).rejects.toThrow('Network error');
      expect(mockToastError).toHaveBeenCalledWith('Export failed: Network error');
    });

    it('should show error when no tenant_id', async () => {
      // Override auth mock temporarily
      const origMock = vi.fn();
      const authModule = await import('@/contexts/AuthContext');
      origMock.mockReturnValue({ profile: null });
      vi.spyOn(authModule, 'useAuth').mockReturnValue({ profile: null } as never);

      const { result } = renderHook(() => useExport());
      await result.current.exportStudents('csv');
      expect(mockToastError).toHaveBeenCalledWith('No tenant ID available');
    });
  });

  describe('exportGrades', () => {
    it('should download grades with filters', async () => {
      setupDOM();
      mockGet.mockResolvedValue({ data: 'grade-pdf' });

      const { result } = renderHook(() => useExport());
      await result.current.exportGrades('pdf', 'student1', 'term1');

      expect(mockGet).toHaveBeenCalledWith(
        expect.stringContaining('/export/grades/pdf'),
        { responseType: 'blob' }
      );
      const url = mockGet.mock.calls[0][0] as string;
      expect(url).toContain('studentId=student1');
      expect(url).toContain('termId=term1');
    });

    it('should download grades without filters', async () => {
      setupDOM();
      mockGet.mockResolvedValue({ data: createCsvBlob([['grades-csv']]) });

      const { result } = renderHook(() => useExport());
      await result.current.exportGrades('csv');

      const url = mockGet.mock.calls[0][0] as string;
      expect(url).toContain('/export/grades/csv');
    });

    it('should handle export failure', async () => {
      setupDOM();
      mockGet.mockRejectedValue(new Error('Server error'));

      const { result } = renderHook(() => useExport());
      await expect(result.current.exportGrades('csv')).rejects.toThrow();
      expect(mockToastError).toHaveBeenCalled();
    });
  });

  describe('exportToCSV', () => {
    it('should generate CSV from data', async () => {
      const { links } = setupDOM();
      const { result } = renderHook(() => useExport());

      const data = [
        { name: 'Alice', grade: 'A' },
        { name: 'Bob', grade: 'B' },
      ];

      await result.current.exportToCSV(data, 'students');
      expect(links[0].click).toHaveBeenCalled();
      expect(mockToastSuccess).toHaveBeenCalledWith('Export successful');
    });

    it('should handle CSV special characters', async () => {
      setupDOM();
      const { result } = renderHook(() => useExport());

      const data = [{ name: 'Alice, Jr.', note: 'Has "special" chars' }];
      await result.current.exportToCSV(data, 'test');
      expect(mockToastSuccess).toHaveBeenCalled();
    });

    it('should show error for empty data', async () => {
      const { result } = renderHook(() => useExport());
      await result.current.exportToCSV([], 'empty');
      expect(mockToastError).toHaveBeenCalledWith('No data to export');
    });
  });

  describe('exportToJSON', () => {
    it('should generate JSON download', () => {
      const { links } = setupDOM();
      const { result } = renderHook(() => useExport());

      const data = [{ id: '1', name: 'Alice' }];
      result.current.exportToJSON(data, 'export');
      expect(links[0].click).toHaveBeenCalled();
      expect(mockToastSuccess).toHaveBeenCalledWith('Export successful');
    });

    it('should show error for empty data', () => {
      const { result } = renderHook(() => useExport());
      result.current.exportToJSON([], 'empty');
      expect(mockToastError).toHaveBeenCalledWith('No data to export');
    });
  });
});
