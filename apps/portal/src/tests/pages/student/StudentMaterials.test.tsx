import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  service: {
    getStudentProfile: vi.fn(),
    getLegacyTimetableEntries: vi.fn(),
    getCourseMaterials: vi.fn(),
    getSignedUrl: vi.fn(),
  },
  downloadCourseMaterial: vi.fn(),
  listProps: null as null | { onDownload: (material: unknown) => Promise<void> },
}));

vi.mock('@/lib/api/lms', () => ({
  downloadCourseMaterial: (...args: unknown[]) => h.downloadCourseMaterial(...args),
}));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/api/student-portal', () => ({
  studentPortalService: h.service,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => (
    <button data-testid="error-state" data-retryable={typeof retry === 'function'}>error-state</button>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children }: any) => <div>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <span />,
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/pages/student/StudentMaterialsList', () => ({
  StudentMaterialsList: (props: any) => {
    h.listProps = props;
    return <div data-testid="StudentMaterialsList">{props.children || 'StudentMaterialsList'}</div>;
  },
}));

import StudentMaterials from '@/pages/student/StudentMaterials';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StudentMaterials', () => {
  beforeEach(() => {
    qc.clear();
    h.service.getStudentProfile.mockReset().mockResolvedValue({
      id: 's1',
      student_enrollments: [{ class_section_id: 'class-1' }],
    });
    h.service.getLegacyTimetableEntries.mockReset().mockResolvedValue([
      { subjects: { id: 'course-1', name: 'Math', code: 'MATH' } },
    ]);
    h.service.getCourseMaterials.mockReset().mockResolvedValue([]);
    h.service.getSignedUrl.mockReset().mockResolvedValue(null);
  });

  it('renders without crashing', () => {
    const { container } = wrap(<StudentMaterials />);
    expect(container).toBeTruthy();
  });

  it('renders a retryable error instead of profile-not-found when the profile read fails', async () => {
    h.service.getStudentProfile.mockRejectedValue(new Error('profile unavailable'));
    const { findByTestId, queryByTestId } = wrap(<StudentMaterials />);
    expect(await findByTestId('error-state')).toHaveAttribute('data-retryable', 'true');
    expect(queryByTestId('alert')).toBeNull();
  });

  it('renders a retryable error instead of no courses when the course read fails', async () => {
    h.service.getLegacyTimetableEntries.mockRejectedValue(new Error('courses unavailable'));
    const { findByTestId, queryByTestId } = wrap(<StudentMaterials />);
    expect(await findByTestId('error-state')).toHaveAttribute('data-retryable', 'true');
    expect(queryByTestId('StudentMaterialsList')).toBeNull();
  });

  describe('download (INV-STORAGE-006)', () => {
    it('fetches a stored file through the authorized backend route by material id', async () => {
      h.downloadCourseMaterial.mockReset().mockResolvedValue('https://signed.example/m1');
      const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
      const { findByTestId } = wrap(<StudentMaterials />);
      await findByTestId('StudentMaterialsList');
      await h.listProps!.onDownload({ id: 'm1', has_file: true, file_name: 'Notes' });
      expect(h.downloadCourseMaterial).toHaveBeenCalledWith('m1');
      expect(openSpy).toHaveBeenCalledWith('https://signed.example/m1', '_blank', 'noopener,noreferrer');
      expect(h.service.getSignedUrl).not.toHaveBeenCalled();
      openSpy.mockRestore();
    });

    it('opens a hyperlink material as-is without asking the backend for a file', async () => {
      h.downloadCourseMaterial.mockReset();
      const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
      const { findByTestId } = wrap(<StudentMaterials />);
      await findByTestId('StudentMaterialsList');
      await h.listProps!.onDownload({
        id: 'm2',
        has_file: false,
        external_url: 'https://www.youtube.com/watch?v=x',
      });
      expect(h.downloadCourseMaterial).not.toHaveBeenCalled();
      expect(openSpy).toHaveBeenCalledWith('https://www.youtube.com/watch?v=x', '_blank', 'noopener,noreferrer');
      openSpy.mockRestore();
    });
  });
});
