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

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const fetchCoursePageWithRelations = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/classes', () => ({
  fetchCoursePageWithRelations: (...args: unknown[]) => fetchCoursePageWithRelations(...args),
  deleteCourse: vi.fn(),
  updateCourse: vi.fn(),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

import { CoursesTable } from '@/components/courses/CoursesTable';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CoursesTable', () => {
  beforeEach(() => {
    fetchCoursePageWithRelations.mockReset().mockResolvedValue({
      data: [{
        id: 'course-1', code: 'CS101', name: 'Introduction to Computer Science',
        credits: 3, program: { id: 'program-1', name: 'BSc Computer Science' },
      }],
      meta: { total: 101, page: 1, limit: 25, hasMore: true },
    });
  });

  it('renders CoursesTable without crashing', () => {
    const { container } = wrap(<CoursesTable searchQuery="" />);
    expect(container).toBeTruthy();
  });

  it('does not advertise a department field absent from the course contract', async () => {
    wrap(<CoursesTable searchQuery="" />);

    await screen.findByText('CS101');
    expect(screen.queryByText('Department')).toBeNull();
  });

  it('sends search to a bounded authoritative page instead of materialising the catalogue', async () => {
    wrap(<CoursesTable searchQuery="  Math  " />);

    await waitFor(() =>
      expect(fetchCoursePageWithRelations).toHaveBeenCalledWith({
        search: 'Math', page: 1, limit: 25,
      }),
    );
  });

  it('exposes continuation so course row 101 remains manageable', async () => {
    wrap(<CoursesTable searchQuery="" />);
    expect(await screen.findByText('101 matching courses')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
  });
});
