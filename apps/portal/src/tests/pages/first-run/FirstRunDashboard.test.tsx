import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { runAxe } from '@/tests/setup/axe-helper';
import { FirstRunDashboard } from '@/components/dashboard/first-run/FirstRunDashboard';
import { FirstRunUnavailable, type FirstRunPort, type ApprovalRequirement } from '@/components/dashboard/first-run/first-run-port';
import { FIRST_RUN_READ_TIMEOUT_MS } from '@/components/dashboard/first-run/use-first-run-read';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn() } }));
const scope = { tenantId: 'tenant-a', schoolId: 'school-a', personId: 'person-a' };
const empty = { totalStudents: 0, totalStaff: 0, totalClasses: 0, pendingInvites: 0 };
function fakePort(approval: ApprovalRequirement = { status: 'not-required' }): FirstRunPort {
  return { readStats: vi.fn(async () => empty), readProgress: vi.fn(async () => []),
    readApproval: vi.fn(async () => approval) };
}
function Location() { return <output aria-label="Current destination">{useLocation().pathname}</output>; }
function view(port: FirstRunPort, canOpen = (_path: string) => true) {
  return render(<MemoryRouter><FirstRunDashboard scope={scope} port={port} canOpen={canOpen} /><Location /></MemoryRouter>);
}
const pending = <T,>() => new Promise<T>(() => {});

describe('first-school honest states, axe and keyboard', () => {
  for (const state of ['loading', 'empty', 'data', 'error', 'refused', 'approval-needed'] as const) {
    it(`${state}: accessible, truthful and keyboard-operable without blocking other work`, async () => {
      const port = fakePort();
      if (state === 'loading') {
        port.readStats = () => pending(); port.readProgress = () => pending(); port.readApproval = () => pending();
      } else if (state === 'error' || state === 'refused') {
        const fail = async () => { throw state === 'refused' ? new FirstRunUnavailable() : new Error('offline'); };
        port.readStats = fail; port.readProgress = fail; port.readApproval = fail;
      } else if (state === 'data') {
        port.readStats = vi.fn(async () => ({ totalStudents: 12, totalStaff: 3, totalClasses: 2, pendingInvites: 1 }));
        port.readProgress = async () => ['org_basics'];
      } else if (state === 'approval-needed') {
        port.readApproval = async () => ({ status: 'required', approverId: null, subjectId: scope.personId });
      }
      const { container } = view(port);
      if (state === 'loading') expect(screen.getByText('Loading school records…')).toBeInTheDocument();
      if (state === 'empty') {
        expect(await screen.findByText('No learners recorded yet.')).toBeInTheDocument();
        expect(screen.getByText('No active classes yet.')).toBeInTheDocument();
        expect(screen.queryByText(/^0$/)).not.toBeInTheDocument();
        expect(screen.getAllByText('No completion recorded yet.')).toHaveLength(4);
      }
      if (state === 'data') {
        expect(await screen.findByText('Recorded: 12')).toBeInTheDocument();
        expect(await screen.findByText(/Saved progress: recorded complete/)).toBeInTheDocument();
      }
      if (state === 'error') expect(await screen.findByText(/Could not verify school records/)).toBeInTheDocument();
      if (state === 'refused') expect(await screen.findByText(/school records: not available yet/)).toBeInTheDocument();
      if (state === 'approval-needed') expect(await screen.findByText(/Invite another person and name an approver/)).toBeInTheDocument();
      expect((await runAxe(container)).violations).toEqual([]);
      const user = userEvent.setup();
      await user.tab();
      const first = screen.getAllByRole(state === 'loading' ? 'link' : 'button')[0];
      expect(first).toHaveFocus();
      await user.keyboard('{Enter}');
      if (state === 'loading') expect(screen.getByLabelText('Current destination')).toHaveTextContent('/admin/school-settings');
      else expect(screen.getByRole('heading', { name: 'School setup checklist' })).toBeInTheDocument();
      // Unrelated setup destinations survive even a refusal or missing approver.
      expect(within(screen.getByRole('region', { name: 'School setup checklist' })).getByRole('link', { name: 'Add your first learners' })).toHaveAttribute('href', '/students/onboard');
    });
  }

  it('never permits self-approval, including actor or subject equality; another person does not approve from this checklist', async () => {
    const port = fakePort({ status: 'required', approverId: scope.personId, subjectId: 'person-b' });
    const rendered = view(port);
    expect(await screen.findByText(/Invite another person and name an approver/)).toBeInTheDocument();
    rendered.unmount();
    const other = fakePort({ status: 'required', approverId: 'person-b', subjectId: 'person-b' });
    const next = view(other);
    expect(await screen.findByText(/Invite another person and name an approver/)).toBeInTheDocument();
    next.unmount();
    view(fakePort({ status: 'required', approverId: 'person-c', subjectId: scope.personId }));
    expect(await screen.findByText(/A different named approver is recorded/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Approve/ })).not.toBeInTheDocument();
  });

  it('hides unavailable destinations while keeping authorized steps actionable', async () => {
    view(fakePort(), (path) => path === '/students/onboard');
    await screen.findByText('No learners recorded yet.');
    expect(screen.queryByRole('link', { name: /Invite/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Add your first learners' })).toHaveLength(2);
    expect(screen.getByText(/Review school details: your current access does not include this/)).toBeInTheDocument();
  });

  it('keeps checklist and actions usable when the statistics read fails, and retries only that read', async () => {
    const port = fakePort();
    const stats = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(empty);
    port.readStats = stats;
    view(port);
    await screen.findByText(/Could not verify school records/);
    expect(await screen.findAllByText('No completion recorded yet.')).toHaveLength(4);
    await userEvent.click(screen.getByRole('button', { name: 'Retry school records' }));
    await screen.findByText('No learners recorded yet.');
    expect(stats).toHaveBeenCalledTimes(2);
    expect(port.readProgress).toHaveBeenCalledTimes(1);
  });

  it('bounds an unresolved read and ignores its late success after timeout', async () => {
    const port = fakePort();
    let resolveStats: (value: typeof empty) => void = () => {};
    port.readStats = () => new Promise((resolve) => { resolveStats = resolve; });
    view(port);
    await screen.findAllByText('No completion recorded yet.');
    vi.useFakeTimers();
    try {
      // Re-mount after timers are installed so this read deadline is controlled.
      const second = render(<MemoryRouter><FirstRunDashboard scope={{ ...scope, schoolId: 'school-b' }} port={port} canOpen={() => true} /></MemoryRouter>);
      await act(async () => { await Promise.resolve(); vi.advanceTimersByTime(FIRST_RUN_READ_TIMEOUT_MS); });
      expect(within(second.container).getByText(/Could not verify school records/)).toBeInTheDocument();
      await act(async () => resolveStats(empty));
      expect(within(second.container).queryByText('No learners recorded yet.')).not.toBeInTheDocument();
    } finally { vi.useRealTimers(); }
  });

  it('drops old tenant and principal replies during a scope transition without caching private values', async () => {
    const port = fakePort();
    let resolveOld: (value: typeof empty) => void = () => {};
    port.readStats = vi.fn().mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }))
      .mockResolvedValue(empty);
    const { rerender } = view(port);
    await waitFor(() => expect(port.readStats).toHaveBeenCalledTimes(1));
    rerender(<MemoryRouter><FirstRunDashboard scope={{ tenantId: 'tenant-b', schoolId: 'school-b', personId: 'person-b' }} port={port} canOpen={() => true} /></MemoryRouter>);
    await screen.findByText('No learners recorded yet.');
    await act(async () => resolveOld({ ...empty, totalStudents: 42 }));
    expect(screen.queryByText('Recorded: 42')).not.toBeInTheDocument();
    expect(screen.getByText('No learners recorded yet.')).toBeInTheDocument();
    expect(port.readStats).toHaveBeenLastCalledWith({ tenantId: 'tenant-b', schoolId: 'school-b', personId: 'person-b' }, expect.any(AbortSignal));
  });
});
