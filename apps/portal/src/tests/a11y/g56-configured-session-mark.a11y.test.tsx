/**
 * G5.6 automated WCAG 2.2 AA checks: /attendance/mark (configured session).
 * States: loading, error (policy unreadable), empty (no published policy),
 * populated (picker, roster with every learner UNMARKED, conflict, error).
 * Keyboard reachability of a status mark action and non-suppressed focus.
 * No denied state: authority comes from the markable-classes read (empty list).
 */
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { lightTheme } from '@/theme/muiTheme';
import { expectFocusNotSuppressed, reachedByTab, wcagAxe } from './g56-helpers';

const api = vi.hoisted(() => ({ getCurrentPolicy: vi.fn(), listMarkableCohorts: vi.fn() }));
const marking = vi.hoisted(() => ({ state: {} as Record<string, unknown> }));

vi.mock('@/lib/api/attendance-configured', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/attendance-configured')>();
  return { ...actual, getCurrentPolicy: api.getCurrentPolicy, listMarkableCohorts: api.listMarkableCohorts };
});
vi.mock('@/lib/api/classes', () => ({ fetchClasses: vi.fn(async () => [{ id: 'cohort-0001', name: 'Form 2 East' }]) }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));
vi.mock('@/hooks/useStableTenantDay', () => ({ useStableTenantDay: () => '2026-01-12' }));
vi.mock('@/pages/attendance/configured/useConfiguredMarking', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/pages/attendance/configured/useConfiguredMarking')>()),
  useConfiguredMarking: () => ({
    state: marking.state,
    open: vi.fn(),
    setMark: vi.fn(),
    commit: vi.fn(),
    reload: vi.fn(),
  }),
}));

import ConfiguredSessionMark from '@/pages/attendance/ConfiguredSessionMark';

const POLICY = {
  id: 'policy-0001-aaaa',
  version_no: 1,
  status: 'published',
  configuration: { sessions: [{ id: 'MORNING' }], statuses: ['PRESENT', 'ABSENT', 'EXCUSED'] },
  published_by: null,
  published_at: null,
  created_at: '2026-01-01T00:00:00.000Z',
};
const IDLE = { phase: 'idle', session: null, learners: [], marks: {}, committed: null, refusal: null, errorMessage: null };
const OPEN = {
  ...IDLE,
  phase: 'ready',
  learners: ['learner-0001-aaaa', 'learner-0002-bbbb'],
  marks: { 'learner-0001-aaaa': 'UNMARKED', 'learner-0002-bbbb': 'UNMARKED' },
  session: {
    id: 'sess-1', organization_id: 'o', cohort_id: 'cohort-0001', session_date: '2026-01-12',
    configured_session_id: 'MORNING', policy_version_id: POLICY.id, roster_version: 1, status: 'open', opened_at: '',
  },
};

const mount = () =>
  render(
    <ThemeProvider theme={lightTheme}>
      <CssBaseline />
      <MemoryRouter><ConfiguredSessionMark /></MemoryRouter>
    </ThemeProvider>,
  );

describe('G5.6 configured attendance marking', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    marking.state = IDLE;
    api.listMarkableCohorts.mockResolvedValue([{ id: 'cohort-0001', name: 'Form 2 East' }]);
    api.getCurrentPolicy.mockResolvedValue(POLICY);
  });

  it('loading state has no violations', async () => {
    api.getCurrentPolicy.mockReturnValue(new Promise(() => undefined));
    const { container } = mount();
    await screen.findByRole('progressbar');
    expect(await wcagAxe(container)).toHaveNoViolations();
  });

  it('error state has no violations', async () => {
    api.getCurrentPolicy.mockRejectedValue(new Error('down'));
    const { container } = mount();
    await screen.findByText(/could not be loaded/i);
    expect(await wcagAxe(container)).toHaveNoViolations();
  });

  it('empty state (no published policy) has no violations', async () => {
    api.getCurrentPolicy.mockResolvedValue(null);
    const { container } = mount();
    await screen.findByTestId('no-policy');
    expect(await wcagAxe(container)).toHaveNoViolations();
  });

  it('populated roster has no violations; a mark action is keyboard reachable with visible focus', async () => {
    marking.state = OPEN;
    const { container } = mount();
    await screen.findByTestId('session-versions');
    expect(await wcagAxe(container)).toHaveNoViolations();
    const present = screen.getAllByRole('button', { name: /present/i })[0];
    expect(await reachedByTab(present)).toBe(true);
    expectFocusNotSuppressed(present);
  });

  it('commit-error phase has no violations', async () => {
    marking.state = { ...OPEN, phase: 'error', errorMessage: 'The commit failed.' };
    const { container } = mount();
    await screen.findByText('The commit failed.');
    expect(await wcagAxe(container)).toHaveNoViolations();
  });
});
