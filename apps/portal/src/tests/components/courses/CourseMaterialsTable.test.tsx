import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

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

const sampleMaterial = {
  id: 'm1',
  title: 'Algebra Notes',
  file_path: 'tenant/m1.pdf',
  file_name: 'algebra.pdf',
  file_size: 2048,
  file_type: 'application/pdf',
  is_published: true,
  category: 'notes',
  courses: { name: 'Math', code: 'MATH101' },
  profiles: { full_name: 'Jane Teacher' },
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe('CourseMaterialsTable', () => {
  it('renders CourseMaterialsTable without crashing', () => {
    useCourseMaterialsMock.mockReturnValue({ data: null, isLoading: true, error: null });
    const { container } = wrap(<CourseMaterialsTable searchQuery={undefined as any} />);
    expect(container).toBeTruthy();
  });

  it('wires the Download button to useDownloadCourseMaterial', () => {
    useCourseMaterialsMock.mockReturnValue({ data: [sampleMaterial], isLoading: false, error: null });
    const { getByLabelText } = wrap(<CourseMaterialsTable searchQuery="" />);
    fireEvent.click(getByLabelText('Download Algebra Notes'));
    expect(downloadMutate).toHaveBeenCalledWith({
      id: 'm1',
      filePath: 'tenant/m1.pdf',
      fileName: 'algebra.pdf',
    });
  });

  it('wires the Delete button to useDeleteCourseMaterial after confirm', () => {
    useCourseMaterialsMock.mockReturnValue({ data: [sampleMaterial], isLoading: false, error: null });
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { getByLabelText } = wrap(<CourseMaterialsTable searchQuery="" />);
    fireEvent.click(getByLabelText('Delete Algebra Notes'));
    expect(confirmSpy).toHaveBeenCalled();
    expect(deleteMutate).toHaveBeenCalledWith({ id: 'm1', filePath: 'tenant/m1.pdf' });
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
      expect(downloadCourseMaterialMock).toHaveBeenCalledWith('m1', 'tenant/m1.pdf');
      expect(openSpy).toHaveBeenCalledWith('https://signed.example/m1.pdf', '_blank', 'noopener,noreferrer');
    });
    openSpy.mockRestore();
  });
});
