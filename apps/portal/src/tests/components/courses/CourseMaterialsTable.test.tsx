import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const deleteMutate = vi.fn();
const downloadMutate = vi.fn();
const useCourseMaterialsMock = vi.fn();
const downloadCourseMaterialMock = vi.fn();

vi.mock('@/hooks/useCourseMaterials', () => ({
  useCourseMaterials: () => useCourseMaterialsMock(),
  useDeleteCourseMaterial: () => ({ mutate: deleteMutate, isPending: false }),
  useDownloadCourseMaterial: () => ({ mutate: downloadMutate, isPending: false }),
}));

vi.mock('@/lib/api/lms', () => ({
  downloadCourseMaterial: (...args: unknown[]) => downloadCourseMaterialMock(...args),
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

import { CourseMaterialsTable } from '@/components/courses/CourseMaterialsTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

// Uses the real backend field names the component now reads. INV-STORAGE-006:
// the backend says only whether a file exists (has_file); file_url is null.
const sampleMaterial = {
  id: 'm1',
  title: 'Algebra Notes',
  file_url: null,
  has_file: true,
  file_size_bytes: 2048,
  material_type: 'document',
  visibility: 'published',
  category: 'notes',
  courses: { name: 'Math', code: 'MATH101' },
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('CourseMaterialsTable', () => {
  it('renders CourseMaterialsTable without crashing', () => {
    useCourseMaterialsMock.mockReturnValue({ data: null, isLoading: true, error: null, refetch: vi.fn() });
    const { container } = wrap(<CourseMaterialsTable searchQuery={undefined as any} />);
    expect(container).toBeTruthy();
  });

  it('renders a retryable failure instead of an empty materials table', () => {
    useCourseMaterialsMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      error: new Error('materials unavailable'),
      refetch: vi.fn(),
    });
    wrap(<CourseMaterialsTable searchQuery="" />);
    expect(screen.getByText('Course materials unavailable')).toBeInTheDocument();
  });

  it('renders the title as the file label, formatted size and status from the real fields', () => {
    useCourseMaterialsMock.mockReturnValue({ data: [sampleMaterial], isLoading: false, error: null });
    const { getAllByText, getByText, queryByText } = wrap(<CourseMaterialsTable searchQuery="" />);
    // No storage key reaches the client; the material title labels the file.
    expect(getAllByText('Algebra Notes').length).toBeGreaterThanOrEqual(1);
    // Size is formatted from file_size_bytes (2048 bytes -> 2.0 KB).
    expect(getByText('2.0 KB')).toBeTruthy();
    // Status derives from visibility !== 'draft'.
    expect(getByText('Published')).toBeTruthy();
    // The "Uploaded By" column was removed (it read profiles.full_name, which was never returned).
    expect(queryByText('Uploaded By')).toBeNull();
  });

  it('wires the Download button to useDownloadCourseMaterial', () => {
    useCourseMaterialsMock.mockReturnValue({ data: [sampleMaterial], isLoading: false, error: null });
    const { getByLabelText } = wrap(<CourseMaterialsTable searchQuery="" />);
    fireEvent.click(getByLabelText('Download Algebra Notes'));
    // INV-STORAGE-006: download by material id; no path is sent.
    expect(downloadMutate).toHaveBeenCalledWith({
      id: 'm1',
      fileName: 'Algebra Notes',
    });
  });

  it('disables View/Download for a material with no stored file', () => {
    useCourseMaterialsMock.mockReturnValue({
      data: [{ ...sampleMaterial, has_file: false }],
      isLoading: false,
      error: null,
    });
    const { getByLabelText } = wrap(<CourseMaterialsTable searchQuery="" />);
    expect((getByLabelText('Download Algebra Notes') as HTMLButtonElement).disabled).toBe(true);
    expect((getByLabelText('View Algebra Notes') as HTMLButtonElement).disabled).toBe(true);
  });

  it('wires the Delete button to useDeleteCourseMaterial after confirm', () => {
    useCourseMaterialsMock.mockReturnValue({ data: [sampleMaterial], isLoading: false, error: null });
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { getByLabelText } = wrap(<CourseMaterialsTable searchQuery="" />);
    fireEvent.click(getByLabelText('Delete Algebra Notes'));
    expect(confirmSpy).toHaveBeenCalled();
    expect(deleteMutate).toHaveBeenCalledWith({ id: 'm1' });
    confirmSpy.mockRestore();
  });

  it('does not delete when confirm is cancelled', () => {
    useCourseMaterialsMock.mockReturnValue({ data: [sampleMaterial], isLoading: false, error: null });
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { getByLabelText } = wrap(<CourseMaterialsTable searchQuery="" />);
    fireEvent.click(getByLabelText('Delete Algebra Notes'));
    expect(deleteMutate).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });

  it('wires the View button to open a signed URL', async () => {
    useCourseMaterialsMock.mockReturnValue({ data: [sampleMaterial], isLoading: false, error: null });
    downloadCourseMaterialMock.mockResolvedValue('https://signed.example/m1.pdf');
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const { getByLabelText } = wrap(<CourseMaterialsTable searchQuery="" />);
    fireEvent.click(getByLabelText('View Algebra Notes'));
    await vi.waitFor(() => {
      expect(downloadCourseMaterialMock).toHaveBeenCalledWith('m1');
      expect(openSpy).toHaveBeenCalledWith('https://signed.example/m1.pdf', '_blank', 'noopener,noreferrer');
    });
    openSpy.mockRestore();
  });
});
