import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useImportWizard } from '@/components/import/useImportWizard';

const mocks = vi.hoisted(() => ({
  toast: vi.fn(),
  readExcelFile: vi.fn().mockResolvedValue({
    sheetNames: ['Sheet1'],
    data: [{ full_name: 'Alice Example' }, { full_name: 'Bob Example' }],
  }),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mocks.toast }),
}));

vi.mock('@/lib/excel-utils', () => ({
  readExcelFile: (...args: unknown[]) => mocks.readExcelFile(...args),
  exportTemplateToExcel: vi.fn(),
}));

describe('useImportWizard', () => {
  it('keeps a partial import open and preserves backend row errors', async () => {
    const onComplete = vi.fn();
    const backendErrors = [{ row: 3, error: 'Email already exists', data: { full_name: 'Bob Example' } }];
    const onImport = vi.fn().mockResolvedValue({ success: 1, failed: 1, errors: backendErrors });
    const { result } = renderHook(() => useImportWizard({
      title: 'Staff Import',
      requiredFields: ['full_name'],
      onImport,
      onComplete,
    }));

    await act(async () => {
      await result.current.handleFileUpload(new File(['data'], 'staff.xlsx'));
    });
    act(() => result.current.handleMappingNext());
    act(() => result.current.handleValidate());
    await act(async () => result.current.handleImport());

    expect(onComplete).not.toHaveBeenCalled();
    expect(result.current.step).toBe('complete');
    expect(result.current.importResult?.errors).toEqual(backendErrors);
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Import completed with errors',
      variant: 'destructive',
    }));
  });

  it('round-trips canonical optional template columns into the import payload', async () => {
    mocks.readExcelFile.mockResolvedValueOnce({
      sheetNames: ['Sheet1'],
      data: [{ full_name: 'Alice Example', email: 'alice@example.test', phone: '+254700000001' }],
    });
    const onImport = vi.fn().mockResolvedValue({ success: 1, failed: 0 });
    const { result } = renderHook(() => useImportWizard({
      title: 'Staff Import',
      requiredFields: ['full_name'],
      optionalFields: ['email', 'phone'],
      onImport,
    }));

    await act(async () => result.current.handleFileUpload(new File(['data'], 'staff.xlsx')));
    expect(result.current.mapping).toEqual({
      full_name: 'full_name',
      email: 'email',
      phone: 'phone',
    });
    act(() => result.current.handleMappingNext());
    act(() => result.current.handleValidate());
    await act(async () => result.current.handleImport());

    expect(onImport).toHaveBeenCalledWith([expect.objectContaining({
      full_name: 'Alice Example',
      email: 'alice@example.test',
      phone: '+254700000001',
      _rowNumber: 2,
    })]);
  });

  it('preserves original spreadsheet coordinates after filtering an invalid row', async () => {
    mocks.readExcelFile.mockResolvedValueOnce({
      sheetNames: ['Sheet1'],
      data: [
        { full_name: '' },
        { full_name: 'Backend Invalid' },
        { full_name: 'Valid Person' },
      ],
    });
    const onImport = vi.fn().mockImplementation(async (rows: Array<Record<string, unknown>>) => ({
      success: 1,
      failed: 1,
      errors: [{ row: rows[0]._rowNumber, error: 'Backend rejected row' }],
    }));
    const { result } = renderHook(() => useImportWizard({
      title: 'Staff Import',
      requiredFields: ['full_name'],
      onImport,
    }));

    await act(async () => result.current.handleFileUpload(new File(['data'], 'staff.xlsx')));
    act(() => result.current.handleMappingNext());
    act(() => result.current.handleValidate());
    await act(async () => result.current.handleImport());

    expect(onImport).toHaveBeenCalledWith([
      expect.objectContaining({ full_name: 'Backend Invalid', _rowNumber: 3 }),
      expect.objectContaining({ full_name: 'Valid Person', _rowNumber: 4 }),
    ]);
    expect(result.current.importResult?.errors?.[0]?.row).toBe(3);
  });
});
