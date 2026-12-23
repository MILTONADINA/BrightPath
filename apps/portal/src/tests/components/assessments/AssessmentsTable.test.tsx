import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/api/grades', () => ({
  fetchAssessmentsWithRelations: vi.fn(),
  deleteAssessment: vi.fn()
}));

const toastMock = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: toastMock })
}));

vi.mock('@/lib/constants/grades', () => ({
  ASSESSMENT_STATUS: { DRAFT: 'draft', PUBLISHED: 'published' }
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { AssessmentsTable } from '@/components/assessments/AssessmentsTable';
import { fetchAssessmentsWithRelations, deleteAssessment } from '@/lib/api/grades';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AssessmentsTable', () => {
  beforeEach(() => {
    toastMock.mockClear();
    vi.mocked(fetchAssessmentsWithRelations).mockResolvedValue([
      {
        id: 'a1',
        name: 'Mid-term',
        type: 'exam',
        max_marks: 100,
        workflow_status: 'draft',
        classes: { name: 'Form 2' },
        courses: { course_code: 'MATH-2', course_name: 'Mathematics' },
        date: '2026-08-20',
      }
    ] as any);
  });

  it('shows "Loading assessments..." and then queries with the trimmed search term', async () => {
    wrap(<AssessmentsTable searchQuery="  Mid  " />);
    expect(screen.getByText('Loading assessments...')).toBeInTheDocument();
    expect(await screen.findByText('Form 2')).toBeInTheDocument();
    expect(fetchAssessmentsWithRelations).toHaveBeenCalledWith('Mid');
  });

  it('shows "Assessments unavailable" instead of an empty list when the read fails', async () => {
    vi.mocked(fetchAssessmentsWithRelations).mockRejectedValueOnce(new Error('denied'));
    wrap(<AssessmentsTable searchQuery="failing-search" />);
    expect(await screen.findByText('Assessments unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No assessments found')).toBeNull();
  });

  it('renders the exact list contract rather than stale field aliases', async () => {
    wrap(<AssessmentsTable searchQuery="" />);
    expect(await screen.findByText('exam')).toBeInTheDocument();
    expect(screen.getByText('Form 2')).toBeInTheDocument();
    expect(screen.getByText('MATH-2 - Mathematics')).toBeInTheDocument();
    expect(screen.getByText('100')).toBeInTheDocument();
  });

  it('shows a success toast (object API) after deleting an assessment', async () => {
    vi.mocked(deleteAssessment).mockResolvedValue(undefined as any);
    const { findByLabelText } = wrap(<AssessmentsTable searchQuery="" />);
    const delBtn = await findByLabelText('Delete assessment');
    delBtn.click();
    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith({ title: 'Assessment deleted successfully' })
    );
  });

  it('shows a destructive error toast (object API) when delete fails', async () => {
    vi.mocked(deleteAssessment).mockRejectedValue(new Error('boom'));
    const { findByLabelText } = wrap(<AssessmentsTable searchQuery="" />);
    const delBtn = await findByLabelText('Delete assessment');
    delBtn.click();
    await waitFor(() =>
      expect(toastMock).toHaveBeenCalledWith({
        title: 'Error deleting assessment',
        variant: 'destructive',
      })
    );
  });
});
