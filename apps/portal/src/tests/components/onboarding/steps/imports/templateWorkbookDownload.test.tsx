import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const excelMock = vi.hoisted(() => ({
  instances: [] as Array<{
    addWorksheet: ReturnType<typeof vi.fn>;
    worksheet: {
      addRow: ReturnType<typeof vi.fn>;
      getCell: ReturnType<typeof vi.fn>;
    };
  }>,
}));

vi.mock('exceljs', () => ({
  Workbook: class Workbook {
    worksheet = {
      addRow: vi.fn(),
      getCell: vi.fn(() => ({})),
    };

    addWorksheet = vi.fn(() => this.worksheet);

    constructor() {
      excelMock.instances.push(this);
    }
  },
}));

vi.mock('@/lib/excel-utils', () => ({
  downloadWorkbook: vi.fn().mockResolvedValue(undefined),
  readExcelFile: vi.fn(),
}));

vi.mock('@/lib/utils/download', () => ({ downloadBlob: vi.fn() }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn() },
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/analytics', () => ({
  Analytics: {
    trackImportValidationStarted: vi.fn(),
    trackImportValidationSucceeded: vi.fn(),
    trackImportValidationFailed: vi.fn(),
    trackImportCommitted: vi.fn(),
  },
}));
vi.mock('@/lib/api/student-import', () => ({
  getStudentImportContext: vi.fn().mockResolvedValue({ profile: { tenant_id: 'tenant-1' } }),
  getClassSectionsForStudentImport: vi.fn().mockResolvedValue([{ name: 'Form 1A' }]),
  getClassesWithPrograms: vi.fn(),
}));
vi.mock('@/lib/api/classes-import', () => ({
  getClassImportContext: vi.fn().mockResolvedValue({
    profile: { organization_id: 'school-1', school_id: 'school-1' },
  }),
  getProgramsForClassImport: vi.fn().mockResolvedValue([{ name: 'Form 1' }]),
}));
vi.mock('@/lib/api/course-import', () => ({
  getCourseImportContext: vi.fn().mockResolvedValue({ profile: { tenant_id: 'tenant-1' } }),
  getProgramsForImport: vi.fn().mockResolvedValue([{ name: 'Form 1' }]),
}));

import { downloadWorkbook } from '@/lib/excel-utils';
import { useClassesImport } from '@/components/onboarding/steps/imports/hooks/useClassesImport';
import { useCourseTemplates } from '@/components/onboarding/steps/imports/hooks/useCourseTemplates';
import { useStudentImportTemplates } from '@/components/onboarding/steps/imports/hooks/useStudentImportTemplates';

describe('onboarding XLSX template preservation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    excelMock.instances.length = 0;
  });

  it('downloads the student workbook that owns its validation cells', async () => {
    const { result } = renderHook(() => useStudentImportTemplates());

    await act(() => result.current.downloadTemplate('xlsx'));

    const workbook = excelMock.instances[0];
    expect(workbook.worksheet.getCell).toHaveBeenCalledWith('E2');
    expect(workbook.worksheet.getCell).toHaveBeenCalledWith('L2');
    expect(workbook.worksheet.getCell).toHaveBeenCalledWith('H2');
    expect(downloadWorkbook).toHaveBeenCalledWith(workbook, 'students_template.xlsx');
  });

  it('downloads the classes workbook that owns its program validation cells', async () => {
    const { result } = renderHook(() => useClassesImport('correlation-1', vi.fn()));

    await act(() => result.current.downloadTemplate('xlsx'));

    const workbook = excelMock.instances[0];
    expect(workbook.worksheet.getCell).toHaveBeenCalledWith('B2');
    expect(downloadWorkbook).toHaveBeenCalledWith(workbook, 'classes_template.xlsx');
  });

  it('downloads the course workbook that owns its program validation cells', async () => {
    const { result } = renderHook(() => useCourseTemplates());

    await act(() => result.current.downloadTemplate('xlsx'));

    const workbook = excelMock.instances[0];
    expect(workbook.worksheet.getCell).toHaveBeenCalledWith('C2');
    expect(downloadWorkbook).toHaveBeenCalledWith(workbook, 'courses_template.xlsx');
  });
});
