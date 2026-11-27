import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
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
}));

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
  StudentMaterialsList: (props: any) => <div data-testid="StudentMaterialsList">{props.children || 'StudentMaterialsList'}</div>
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

  it('requests materials for the enrolled subject ids in the caller tenant', async () => {
    wrap(<StudentMaterials />);
    await waitFor(() => expect(h.service.getCourseMaterials).toHaveBeenCalledWith(['course-1'], 't1'));
  });
});
