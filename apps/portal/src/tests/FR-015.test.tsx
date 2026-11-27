/**
 * Feature 40 FR-015 (BP-UX-PERFORMANCE-SEMANTICS-001) on real portal routes:
 * - the authenticated shell boundary clears the query cache before another
 *   principal / tenant / school context paints;
 * - the attendance register keeps row identity and focus while the draft
 *   re-renders, and pages large registers without a silent cut;
 * - an unconfirmed register save is pending, never success.
 */
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, fireEvent, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderUx } from '@/components/ux/__tests__/ux-test-utils';
import type { AttendanceDraft } from '@/pages/attendance-marking-guard';

const auth = vi.hoisted(() => ({
  state: { userId: 'principal-a' as string | null, tenantId: 'tenant-1' as string | null, schoolId: 'school-1' as string | null },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: auth.state.userId ? { id: auth.state.userId } : null,
    getCurrentTenantId: () => auth.state.tenantId,
    getCurrentOrganizationId: () => auth.state.schoolId,
  }),
}));

import { PortalPrincipalBoundary } from '@/layouts/PortalPrincipalBoundary';
import { principalViewContext, UNSCOPED } from '@/layouts/PortalPrincipalBoundary.helpers';
import { AttendanceTable, type Enrollment } from '@/pages/MarkAttendanceTable';
import { registerPage, REGISTER_PAGE_SIZE } from '@/pages/attendance/register-paging';
import { classifyRegisterSaveFailure, useRegisterSavePhase } from '@/pages/attendance/useRegisterSavePhase';
import { PendingMutationStatus } from '@/components/ux';

function CachedGreeting() {
  const { data } = useQuery({ queryKey: ['greeting'], queryFn: () => Promise.resolve('fresh'), staleTime: Infinity });
  return <p data-testid="greeting">{data}</p>;
}

function roster(n: number): Enrollment[] {
  return Array.from({ length: n }, (_, i) => ({
    student_id: `stu-${i + 1}`,
    students: { admission_number: `A${i + 1}`, profiles: { full_name: `Learner ${i + 1}` } },
  }));
}

describe('FR-015 principal cache boundary on the authenticated shell', () => {
  it('derives the context from principal, tenant and school; keeps scope on a same-principal profile refresh', () => {
    expect(principalViewContext(null, 't', 's', null)).toBeNull();
    const a = principalViewContext('p', 't', 's', null)!;
    expect(principalViewContext('p', null, null, a)).toEqual(a);
    expect(principalViewContext('q', null, null, a)).toEqual({ principalId: 'q', tenantId: UNSCOPED, schoolId: UNSCOPED });
  });

  it('never paints the previous principal cached content under a new principal', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    client.setQueryData(['greeting'], 'cached-for-principal-a');
    const clearSpy = vi.spyOn(client, 'clear');
    const seen: Array<string | null> = [];
    function Probe() {
      seen.push(`${auth.state.userId}:${client.getQueryData(['greeting']) ?? ''}`);
      return <CachedGreeting />;
    }
    const tree = () => (
      <QueryClientProvider client={client}>
        <PortalPrincipalBoundary>
          <Probe />
        </PortalPrincipalBoundary>
      </QueryClientProvider>
    );
    auth.state = { userId: 'principal-a', tenantId: 'tenant-1', schoolId: 'school-1' };
    const view = renderUx(tree());
    expect(clearSpy).toHaveBeenCalledTimes(1);

    client.setQueryData(['greeting'], 'cached-for-principal-a');
    auth.state = { userId: 'principal-b', tenantId: 'tenant-1', schoolId: 'school-1' };
    seen.length = 0;
    await act(async () => {
      view.rerender(tree());
    });
    expect(clearSpy).toHaveBeenCalledTimes(2);
    expect(seen.some((s) => s?.startsWith('principal-b:cached-for-principal-a'))).toBe(false);
    expect(screen.queryByText('cached-for-principal-a')).toBeNull();
  });

  it('a school change for the same principal also clears before paint', async () => {
    const client = new QueryClient();
    const clearSpy = vi.spyOn(client, 'clear');
    auth.state = { userId: 'principal-a', tenantId: 'tenant-1', schoolId: 'school-1' };
    const tree = () => (
      <QueryClientProvider client={client}>
        <PortalPrincipalBoundary>
          <p>shell</p>
        </PortalPrincipalBoundary>
      </QueryClientProvider>
    );
    const view = renderUx(tree());
    auth.state = { userId: 'principal-a', tenantId: 'tenant-1', schoolId: 'school-2' };
    await act(async () => {
      view.rerender(tree());
    });
    expect(clearSpy).toHaveBeenCalledTimes(2);
  });
});

describe('FR-015 register row identity and focus', () => {
  it('keeps focus on the control in use while the draft re-renders', () => {
    const enrollments = roster(3);
    const draft = (status: 'unmarked' | 'present'): AttendanceDraft =>
      Object.fromEntries(enrollments.map((e) => [e.student_id, { status, remarks: '' }]));
    const onStatusChange = vi.fn();
    const view = renderUx(
      <AttendanceTable enrollments={enrollments} attendance={draft('unmarked')} onStatusChange={onStatusChange} onRemarksChange={vi.fn()} />,
    );
    const button = screen.getByRole('button', { name: 'Present: Learner 2' });
    button.focus();
    fireEvent.click(button);
    expect(onStatusChange).toHaveBeenCalledWith('stu-2', 'present');
    view.rerender(
      <AttendanceTable enrollments={enrollments} attendance={draft('present')} onStatusChange={onStatusChange} onRemarksChange={vi.fn()} />,
    );
    expect(document.activeElement).toBe(button);
    expect(button.closest('tr')?.getAttribute('data-row-id')).toBe('stu-2');
  });

  it('pages a register above the bound with stable ids and positions, never a silent cut', () => {
    const enrollments = roster(REGISTER_PAGE_SIZE + 20);
    renderUx(<AttendanceTable enrollments={enrollments} attendance={{}} onStatusChange={vi.fn()} onRemarksChange={vi.fn()} />);
    expect(document.querySelectorAll('tbody tr')).toHaveLength(REGISTER_PAGE_SIZE);
    expect(screen.queryByText(/Only the first 100 rows/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Next learners' }));
    const rows = document.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(20);
    expect(rows[0].getAttribute('data-row-id')).toBe(`stu-${REGISTER_PAGE_SIZE + 1}`);
    expect(rows[0].getAttribute('aria-rowindex')).toBe(String(REGISTER_PAGE_SIZE + 2));
    expect(document.activeElement?.hasAttribute('data-ux-table-scroll')).toBe(true);
    expect(registerPage(enrollments, 99).page).toBe(1);
  });
});

describe('FR-015 an unconfirmed register save is never success', () => {
  it('stays pending until the entries write answers, then confirmed', async () => {
    let resolveBulk: (v: unknown) => void = () => undefined;
    const create = vi.fn(() => Promise.resolve({ id: 's1' }));
    const bulk = vi.fn(() => new Promise((r) => { resolveBulk = r; }));
    const { result } = renderHook(() => useRegisterSavePhase(create, bulk));
    await act(async () => {
      await result.current.createAttendanceSession({}, { idempotencyKey: 'k:session' });
    });
    expect(result.current.phase).toBe('pending');
    let done: Promise<unknown> = Promise.resolve();
    act(() => {
      done = result.current.bulkUpsertAttendance([], { idempotencyKey: 'k:entries' });
    });
    expect(result.current.phase).toBe('pending');
    renderUx(<PendingMutationStatus phase={result.current.phase} />);
    expect(screen.queryByText('Saved')).toBeNull();
    await act(async () => {
      resolveBulk({ ok: true });
      await done;
    });
    expect(result.current.phase).toBe('confirmed');
  });

  it('classifies a definite rejection as failed and a lost answer as unknown with its reference', async () => {
    expect(classifyRegisterSaveFailure({ response: { status: 422 } })).toBe('failed');
    expect(
      classifyRegisterSaveFailure({ response: { status: 503, data: { error: { code: 'ATTENDANCE.REGISTER.NOT_SAVED_RETRYABLE' } } } }),
    ).toBe('failed');
    expect(classifyRegisterSaveFailure({ response: { status: 502 } })).toBe('unknown');
    expect(classifyRegisterSaveFailure(new TypeError('Failed to fetch'))).toBe('unknown');

    const bulk = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    const { result } = renderHook(() => useRegisterSavePhase(vi.fn(), bulk));
    await act(async () => {
      await result.current.bulkUpsertAttendance([], { idempotencyKey: 'ref-1:entries' }).catch(() => undefined);
    });
    expect(result.current.phase).toBe('unknown');
    expect(result.current.reference).toBe('ref-1:entries');
    act(() => result.current.reset());
    expect(result.current.phase).toBe('unknown');
    act(() => result.current.settle());
    expect(result.current.phase).toBe('idle');
  });
});
