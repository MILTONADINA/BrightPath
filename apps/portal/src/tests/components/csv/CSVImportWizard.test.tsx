import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

interface Result { success: number; failed: number; errors: string[] }

const mocks = vi.hoisted(() => ({
  profile: { id: 'u1', tenant_id: 't1', school_id: 's1' as string | null },
  toast: vi.fn(),
  parseCSV: vi.fn(),
  bulkImportStudents: vi.fn(),
  bulkImportStaff: vi.fn(),
  downloadBlob: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: mocks.profile }) }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Pacific/Kiritimati' }, isLoading: false }),
}));
vi.mock('@/lib/csvParser', () => ({
  parseCSV: mocks.parseCSV,
  bulkImportStudents: mocks.bulkImportStudents,
  bulkImportStaff: mocks.bulkImportStaff,
  bulkImportCourses: vi.fn(),
  bulkImportFeeStructures: vi.fn(),
}));
vi.mock('@/lib/utils/download', () => ({ downloadBlob: mocks.downloadBlob }));
vi.mock('@/lib/pii-safe-logger', () => ({ safeLogger: { log: vi.fn(), logMetrics: vi.fn() } }));
vi.mock('@/components/csv/CSVImportResult', () => ({
  CSVImportResult: ({ result }: { result: Result }) => (
    <output data-testid="import-result">{`${result.success}/${result.failed}: ${result.errors.join('; ')}`}</output>
  ),
}));

import { CSVImportWizard } from '@/components/csv/CSVImportWizard';

const chooseFile = (name = 'students.csv') => {
  const file = new File(['full_name\nAmina'], name, { type: 'text/csv' });
  fireEvent.change(screen.getByLabelText('CSV File'), { target: { files: [file] } });
  return file;
};

describe('CSVImportWizard', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-03-10T09:00:00Z'));
    mocks.profile = { id: 'u1', tenant_id: 't1', school_id: 's1' };
    for (const m of [mocks.toast, mocks.parseCSV, mocks.bulkImportStudents, mocks.bulkImportStaff, mocks.downloadBlob]) m.mockReset();
  });
  afterEach(() => vi.useRealTimers());

  it('keeps Import disabled until a CSV file is chosen, then shows the file name', () => {
    render(<CSVImportWizard />);
    expect(screen.getByRole('button', { name: 'Import' })).toBeDisabled();
    chooseFile();
    expect(screen.getByText(/Selected: students\.csv/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Import' })).toBeEnabled();
  });

  it('refuses to import without a school context and parses nothing', async () => {
    mocks.profile = { id: 'u1', tenant_id: 't1', school_id: null };
    render(<CSVImportWizard />);
    chooseFile();
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    expect(await screen.findByTestId('import-result')).toHaveTextContent('School context missing');
    expect(mocks.parseCSV).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'School Context Required', variant: 'destructive' }));
  });

  it('imports students with the profile scope and one tenant day, then reports the result', async () => {
    const rows = [{ full_name: 'Amina' }];
    mocks.parseCSV.mockResolvedValue(rows);
    mocks.bulkImportStudents.mockResolvedValue({ success: 1, failed: 0, errors: [] });
    render(<CSVImportWizard />);
    const file = chooseFile();
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    await waitFor(() => expect(mocks.bulkImportStudents).toHaveBeenCalledTimes(1));
    expect(mocks.parseCSV).toHaveBeenCalledWith(file);
    expect(mocks.bulkImportStudents).toHaveBeenCalledWith(
      rows,
      { userId: 'u1', tenantId: 't1', schoolId: 's1', tenantDay: '2026-03-10' },
      expect.any(Function),
    );
    expect(await screen.findByTestId('import-result')).toHaveTextContent('1/0:');
    expect(mocks.toast).toHaveBeenCalledWith({ title: 'Import Complete', description: 'Successfully created 1 students record' });
  });

  it('reports an empty CSV as a failed import without calling any bulk importer', async () => {
    mocks.parseCSV.mockResolvedValue([]);
    render(<CSVImportWizard />);
    chooseFile();
    fireEvent.click(screen.getByRole('button', { name: 'Import' }));
    expect(await screen.findByTestId('import-result')).toHaveTextContent('No data found in CSV file');
    expect(mocks.bulkImportStudents).not.toHaveBeenCalled();
  });

  it('downloads the template for the selected entity type', () => {
    render(<CSVImportWizard />);
    fireEvent.click(screen.getByRole('button', { name: 'Template' }));
    expect(mocks.downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'students_template.csv');
  });
});
