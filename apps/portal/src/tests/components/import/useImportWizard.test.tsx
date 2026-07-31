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
  exportToExcel: vi.fn(),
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
});
