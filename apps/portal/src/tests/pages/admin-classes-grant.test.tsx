/**
 * P1-3: an administrator who holds only the BP-ACADEMIC-COHORT-001 school grant
 * gets the /admin/classes entry, and the class form reads the grant's routes.
 */
import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const get = vi.fn();
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: (...a: unknown[]) => get(...a) } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', school_id: 's1' } }),
}));

import { useClasses } from '@/hooks/useClasses';
import { useGradeLevels } from '@/hooks/useGradeLevels';
import { useAcademicYears } from '@/hooks/useAcademicData/academic-years';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

const YEAR = { id: 'y1', name: '2027', start_date: '2027-01-01', end_date: '2027-12-01' };
const ANSWERS: Record<string, unknown> = {
  '/academic/calendar-years': { data: [YEAR], meta: { limit: 25, hasMore: false, nextCursor: null } },
  '/classes/form/grade-levels': [{ id: 'g1', name: 'Grade 1', level: 1 }],
  '/classes/form/classes': { data: [], meta: { limit: 100, hasMore: false, nextCursor: null } },
};

const useForm = (form: { granted: boolean; ready: boolean }) => ({
  c: useClasses(form),
  g: useGradeLevels(form),
  y: useAcademicYears(form),
});

describe('the class form for a grant-only administrator', () => {
  beforeEach(() => {
    get.mockReset();
    get.mockImplementation((path: string) =>
      Promise.resolve({ data: ANSWERS[path], meta: { hasMore: false } }),
    );
  });

  it('has one menu entry, under the published grant id', () => {
    expect(NAV_OPERATION_BINDINGS['/admin/classes']).toBe('BP-ACADEMIC-COHORT-001');
    const items = buildNavigationItems((route) => route === '/admin/classes', 'test');
    expect(items.filter((item) => item.href === '/admin/classes')).toHaveLength(1);
  });

  it('fills the classes, grade levels and years from the grant routes only', async () => {
    const { result } = renderHook(() => useForm({ granted: true, ready: true }), { wrapper });
    await waitFor(() => expect(result.current.y.data).toHaveLength(1));
    await waitFor(() => expect(result.current.g.gradeLevels).toHaveLength(1));
    expect([...new Set(get.mock.calls.map(([path]) => path))].sort()).toEqual([
      '/academic/calendar-years',
      '/classes/form/classes',
      '/classes/form/grade-levels',
    ]);
  });

  it('follows the class cursor to the end and orders the classes by name', async () => {
    get.mockImplementation((path: string, config?: { params?: { cursor?: string } }) => {
      if (path !== '/classes/form/classes') return Promise.resolve({ data: ANSWERS[path] });
      const last = config?.params?.cursor === 'next';
      return Promise.resolve({
        data: {
          data: [last ? { id: 'c2', name: 'Alpha' } : { id: 'c1', name: 'Beta' }],
          meta: { limit: 100, hasMore: !last, nextCursor: last ? null : 'next' },
        },
      });
    });
    const { result } = renderHook(() => useClasses({ granted: true, ready: true }), { wrapper });
    await waitFor(() => expect(result.current.classes).toHaveLength(2));
    expect(result.current.classes?.map((row) => row.name)).toEqual(['Alpha', 'Beta']);
  });

  it('reads nothing while the grant is unknown', () => {
    renderHook(() => useForm({ granted: false, ready: false }), { wrapper });
    expect(get).not.toHaveBeenCalled();
  });
});
