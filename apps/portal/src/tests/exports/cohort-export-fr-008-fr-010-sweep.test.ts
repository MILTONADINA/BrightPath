/**
 * FR-008 / FR-010 (BP-EXPORT-GENERATE-001) portal sweep. With the cohort-export flag ON
 * no client-side export choke point builds a file from loaded rows: no Blob and no
 * createObjectURL is made, and either the server request dialog opens (the student
 * roster, the only source with a registered request purpose) or a refusal is shown
 * (every other source, including an attendance page that must never be saved as a
 * complete register). With the flag OFF behaviour is unchanged and no flag lookup is
 * made. Import tooling (templates, error reports) stays outside the gate.
 * Written, not run.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const mocks = vi.hoisted(() => {
  const row = { font: {}, fill: {} };
  const sheet = {
    addRow: vi.fn(() => row),
    getRow: vi.fn(() => row),
    columns: [{ width: 1 }],
  };
  const book = {
    addWorksheet: vi.fn(() => sheet),
    xlsx: { writeBuffer: vi.fn(async () => new ArrayBuffer(8)) },
  };
  function Workbook() {
    return book;
  }
  return {
    Workbook,
    book,
    toastError: vi.fn(),
    toastSuccess: vi.fn(),
    isEnabled: vi.fn(async () => true),
  };
});

vi.mock('exceljs', () => ({ Workbook: mocks.Workbook }));
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), {
    success: (...a: unknown[]) => mocks.toastSuccess(...a),
    error: (...a: unknown[]) => mocks.toastError(...a),
  }),
}));
vi.mock('@/lib/featureFlags', () => ({
  featureFlags: { isEnabled: (...a: unknown[]) => mocks.isEnabled(...(a as [])) },
}));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn() } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1' } }),
}));

import { exportToExcel, exportTemplateToExcel } from '@/lib/excel-utils';
import { exportToExcel as exportToExcelCore } from '@/lib/exportUtils/excelCore';
import { exportAssessmentGrades } from '@/lib/exportUtils/grades';
import { exportToCSV as reportsExportToCSV } from '@/lib/api/reports';
import { useExport } from '@/hooks/useExport';
import {
  ATTENDANCE_REGISTER_EXPORT_SOURCE,
  CLIENT_EXPORT_SERVER_REQUIRED,
  officialReportExportSource,
  routeClientExportToServerJob,
} from '@/lib/cohort-exports/client-export-gate';
import {
  closeCohortExportRequest,
  useCohortExportRequestPrefill,
} from '@/lib/cohort-exports/request-intent-store';
import type { Assessment } from '@/lib/api/grades';

const ROWS = [{ name: 'A', score: 1 }];
const ASSESSMENT = { name: 'Quiz', type: 'quiz', max_marks: 10 } as unknown as Assessment;

function prefill() {
  return renderHook(() => useCohortExportRequestPrefill()).result.current;
}

let blobSpy = vi.fn<(parts?: BlobPart[], opts?: BlobPropertyBag) => void>();
const RealBlob = globalThis.Blob;

beforeEach(() => {
  closeCohortExportRequest();
  mocks.toastError.mockClear();
  mocks.toastSuccess.mockClear();
  mocks.isEnabled.mockClear();
  mocks.isEnabled.mockResolvedValue(true);
  mocks.book.xlsx.writeBuffer.mockClear();
  blobSpy = vi.fn<(parts?: BlobPart[], opts?: BlobPropertyBag) => void>();
  globalThis.Blob = class extends RealBlob {
    constructor(parts?: BlobPart[], opts?: BlobPropertyBag) {
      super(parts, opts);
      blobSpy(parts, opts);
    }
  } as typeof Blob;
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:local');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
});

afterEach(() => {
  globalThis.Blob = RealBlob;
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function expectNoBrowserFile() {
  expect(blobSpy).not.toHaveBeenCalled();
  expect(URL.createObjectURL).not.toHaveBeenCalled();
  expect(mocks.book.xlsx.writeBuffer).not.toHaveBeenCalled();
}

describe('FR-008/FR-010 sweep, flag ON', () => {
  beforeEach(() => vi.stubEnv('VITE_FF_COHORT_EXPORTS', 'true'));

  it('excel-utils exportToExcel refuses a source with no server purpose', async () => {
    await expect(exportToExcel(ROWS, 'class_performance', 'Class Performance')).resolves.toBe(false);
    expectNoBrowserFile();
    expect(mocks.toastError).toHaveBeenCalledWith(CLIENT_EXPORT_SERVER_REQUIRED);
    expect(prefill()).toBeNull();
  });

  it('excel-utils exportToExcel opens the server request for the student roster', async () => {
    await expect(exportToExcel(ROWS, 'students', 'students')).resolves.toBe(false);
    expectNoBrowserFile();
    expect(prefill()).toEqual({ source: 'Students', filters: {} });
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it('FR-010: an attendance page is refused as a register, never saved', async () => {
    const built = await exportToExcel(ROWS, 'attendance-report-1A', 'Attendance', ATTENDANCE_REGISTER_EXPORT_SOURCE);
    expect(built).toBe(false);
    expectNoBrowserFile();
    expect(mocks.toastError).toHaveBeenCalledWith(ATTENDANCE_REGISTER_EXPORT_SOURCE.refusal);
    expect(prefill()).toBeNull();
  });

  it('FR-008/FR-009: an official report document is refused in the browser', async () => {
    const source = officialReportExportSource('Financial report');
    await expect(exportToExcel(ROWS, 'financial_report', 'Financial Report', source)).resolves.toBe(false);
    expectNoBrowserFile();
    expect(mocks.toastError).toHaveBeenCalledWith(source.refusal);
  });

  it('excelCore exportToExcel (finance and grade exporters) builds no file', async () => {
    await expect(exportToExcelCore(ROWS, 'invoices', 'Invoices')).resolves.toBe(false);
    expectNoBrowserFile();
    expect(mocks.toastError).toHaveBeenCalledTimes(1);
  });

  it('exportAssessmentGrades (bypasses excelCore) builds no file', async () => {
    await expect(exportAssessmentGrades([{ score: 1 }], ASSESSMENT)).resolves.toBe(false);
    expectNoBrowserFile();
    expect(mocks.toastError).toHaveBeenCalledTimes(1);
  });

  it('api/reports exportToCSV builds no file', async () => {
    await reportsExportToCSV(ROWS, 'report.csv');
    expectNoBrowserFile();
    expect(mocks.toastError).toHaveBeenCalledTimes(1);
  });

  it('useExport exportToCSV gates every filename, not only students', async () => {
    const { result } = renderHook(() => useExport());
    await result.current.exportToCSV(ROWS, 'analytics_report');
    expectNoBrowserFile();
    expect(mocks.toastError).toHaveBeenCalledWith(CLIENT_EXPORT_SERVER_REQUIRED);
    expect(mocks.toastSuccess).not.toHaveBeenCalled();
  });

  it('useExport exportToJSON builds no file', async () => {
    const { result } = renderHook(() => useExport());
    await result.current.exportToJSON(ROWS, 'analytics_report');
    expectNoBrowserFile();
    expect(mocks.toastError).toHaveBeenCalledTimes(1);
  });

  it('falls back to the legacy file only when the runtime flag fails closed', async () => {
    mocks.isEnabled.mockResolvedValueOnce(false);
    await expect(exportToExcel(ROWS, 'x', 'Sheet1')).resolves.toBe(true);
    expect(mocks.book.xlsx.writeBuffer).toHaveBeenCalledTimes(1);
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it('import templates stay outside the gate', async () => {
    await exportTemplateToExcel(ROWS, 'Staff_Import_Template', 'Staff Template');
    expect(mocks.book.xlsx.writeBuffer).toHaveBeenCalledTimes(1);
    expect(mocks.isEnabled).not.toHaveBeenCalled();
  });
});

describe('FR-008/FR-010 sweep, flag OFF', () => {
  beforeEach(() => vi.stubEnv('VITE_FF_COHORT_EXPORTS', ''));

  it('the gate returns false with no flag lookup', async () => {
    await expect(routeClientExportToServerJob(ATTENDANCE_REGISTER_EXPORT_SOURCE)).resolves.toBe(false);
    expect(mocks.isEnabled).not.toHaveBeenCalled();
    expect(mocks.toastError).not.toHaveBeenCalled();
  });

  it('excel-utils and excelCore build the file as before', async () => {
    await expect(exportToExcel(ROWS, 'a', 'Sheet1')).resolves.toBe(true);
    await expect(exportToExcelCore(ROWS, 'b', 'Sheet1')).resolves.toBe(true);
    expect(mocks.book.xlsx.writeBuffer).toHaveBeenCalledTimes(2);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(2);
    expect(mocks.isEnabled).not.toHaveBeenCalled();
    expect(prefill()).toBeNull();
  });

  it('api/reports exportToCSV stays synchronous and builds the file', () => {
    const ret = reportsExportToCSV(ROWS, 'report.csv');
    expect(ret).toBeUndefined();
    expect(blobSpy).toHaveBeenCalledTimes(1);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
  });

  it('useExport exportToCSV and exportToJSON build files as before', async () => {
    const { result } = renderHook(() => useExport());
    await result.current.exportToCSV(ROWS, 'analytics_report');
    const ret = result.current.exportToJSON(ROWS, 'analytics_report');
    expect(ret).toBeUndefined();
    expect(URL.createObjectURL).toHaveBeenCalledTimes(2);
    expect(mocks.toastSuccess).toHaveBeenCalledTimes(2);
    expect(mocks.isEnabled).not.toHaveBeenCalled();
  });
});
