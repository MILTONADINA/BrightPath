import { afterAll, afterEach, beforeAll, describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'teacher' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// Only the API layer is stubbed; the page, its react-query wiring and every UI
// component are real. (`handleCreate`, which an earlier revision of this file
// claimed was undefined, is defined on line 81 of the page.)
const api = vi.hoisted(() => ({
  assessments: [] as any[],
  scores: [] as any[],
  fetchAssessments: undefined as any,
  fetchScores: undefined as any,
  create: undefined as any,
}));
const tenant = vi.hoisted(() => ({ timezone: 'Africa/Nairobi' }));

vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: tenant.timezone }, isLoading: false }),
}));

vi.mock('@/lib/api/institution', () => ({
  fetchJSSPracticalAssessments: (...args: any[]) => api.fetchAssessments(...args),
  fetchJSSPracticalScores: (...args: any[]) => api.fetchScores(...args),
  createJSSPracticalAssessment: (...args: any[]) => api.create(...args),
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

import PracticalAssessments from '@/pages/jss/PracticalAssessments';

// A fresh client per render — a module-level one leaks cached rows between tests
// and would let a broken query still show the previous test's data.
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

const originalTimezone = process.env.TZ;
beforeAll(() => { process.env.TZ = 'Atlantic/Cape_Verde'; });
afterAll(() => {
  if (originalTimezone === undefined) delete process.env.TZ;
  else process.env.TZ = originalTimezone;
});
afterEach(() => { vi.useRealTimers(); });

const ASSESSMENTS = [
  {
    id: 'p1', assessment_name: 'Soil Testing', subject: 'Agriculture',
    assessment_date: '2026-03-04', max_score: 40,
    skills_assessed: ['sampling', 'ph reading', 'recording', 'analysis'],
  },
  {
    id: 'p2', assessment_name: 'Bread Making', subject: 'Home Science',
    assessment_date: '2026-03-11', max_score: 50, skills_assessed: ['kneading'],
  },
];

const statCard = (label: string) => {
  const card = screen
    .getAllByText(label)
    .map((el) => el.closest('.MuiPaper-root'))
    .find((el): el is HTMLElement => el !== null);
  if (!card) throw new Error(`no stat card for ${label}`);
  return card.textContent ?? '';
};

beforeEach(() => {
  api.assessments = ASSESSMENTS;
  api.scores = [];
  api.fetchAssessments = vi.fn(async () => api.assessments);
  api.fetchScores = vi.fn(async () => api.scores);
  api.create = vi.fn(async () => ({ id: 'new' }));
  tenant.timezone = 'Africa/Nairobi';
});

describe('PracticalAssessments', () => {
  it('INV-TRUTH-001: distinguishes an assessments outage from zero records', async () => {
    api.fetchAssessments = vi.fn().mockRejectedValue(new Error('offline'));
    wrap(<PracticalAssessments />);
    expect(await screen.findByTestId('read-error')).toBeTruthy();
    expect(screen.queryByText('No assessments found')).toBeNull();
  });

  it('renders the real page heading and create action', async () => {
    wrap(<PracticalAssessments />);
    expect(screen.getByText('Practical Assessments')).toBeTruthy();
    expect(screen.getByText('CBC hands-on skills assessment for JSS')).toBeTruthy();
    expect(screen.getByText('Create Assessment')).toBeTruthy();
    expect(screen.getByText('Assessment Records')).toBeTruthy();
    await waitFor(() => expect(api.fetchAssessments).toHaveBeenCalledWith('t1'));
  });

  it('renders a row per assessment with subject, date, max score and skills', async () => {
    wrap(<PracticalAssessments />);
    const row = (await screen.findByText('Soil Testing')).closest('tr') as HTMLElement;
    expect(within(row).getByText('Agriculture')).toBeTruthy();
    // INV-TIME-001: this @db.Date is Mar 4 in every viewer timezone.
    expect(within(row).getByText('Mar 4, 2026')).toBeTruthy();
    expect(within(row).getByText('40')).toBeTruthy();
    // Only the first two skills are chips; the rest collapse into a +N badge.
    expect(within(row).getByText('sampling')).toBeTruthy();
    expect(within(row).getByText('ph reading')).toBeTruthy();
    expect(within(row).queryByText('recording')).toBeNull();
    expect(within(row).getByText('+2')).toBeTruthy();
  });

  it('derives the stat cards from the fetched assessments', async () => {
    wrap(<PracticalAssessments />);
    await screen.findByText('Soil Testing');
    expect(statCard('Total Assessments')).toContain('2');
    expect(statCard('This Term')).toContain('2');
    // Two distinct subjects.
    expect(statCard('Subjects')).toContain('2');
    // No assessment selected yet, so no scores are loaded.
    expect(statCard('Students Assessed')).toContain('0');
  });

  it('shows the empty state when the tenant has no assessments', async () => {
    api.assessments = [];
    wrap(<PracticalAssessments />);
    expect(await screen.findByText('No assessments found. Create one to get started.')).toBeTruthy();
    expect(screen.queryByText('Soil Testing')).toBeNull();
  });

  it('shows the loading line before the query resolves', () => {
    let release: (v: any) => void = () => {};
    api.fetchAssessments = vi.fn(() => new Promise((r) => { release = r; }));
    wrap(<PracticalAssessments />);
    expect(screen.getByText('Loading assessments...')).toBeTruthy();
    release([]);
  });

  it('seeds a new assessment from the tenant day rather than UTC', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-08-21T12:30:00.000Z'));
    tenant.timezone = 'Pacific/Kiritimati';

    wrap(<PracticalAssessments />);
    fireEvent.click(await screen.findByText('Create Assessment'));

    expect(screen.getByDisplayValue('2026-08-22')).toBeTruthy();
  });

  it('loads and shows student scores for the selected assessment', async () => {
    api.scores = [
      { id: 's1', score: 34, teacher_comments: 'Careful work', students: { first_name: 'Amina', last_name: 'Yusuf' } },
      { id: 's2', score: 21, teacher_comments: null, students: { first_name: 'Baraka', last_name: 'Ochieng' } },
    ];
    wrap(<PracticalAssessments />);
    const row = (await screen.findByText('Soil Testing')).closest('tr') as HTMLElement;
    fireEvent.click(within(row).getByText('View Scores'));

    await waitFor(() => expect(api.fetchScores).toHaveBeenCalledWith('t1', 'p1'));
    expect(await screen.findByText('Amina Yusuf')).toBeTruthy();
    // Score is shown against the selected assessment's own max.
    expect(screen.getByText('34 / 40')).toBeTruthy();
    expect(screen.getByText('Careful work')).toBeTruthy();
    // A missing comment renders a dash, not blank.
    const baraka = screen.getByText('Baraka Ochieng').closest('tr') as HTMLElement;
    expect(within(baraka).getByText('-')).toBeTruthy();
  });

  it('does not query scores until an assessment is selected', async () => {
    wrap(<PracticalAssessments />);
    await screen.findByText('Soil Testing');
    expect(api.fetchScores).not.toHaveBeenCalled();
  });

  it('reports "no scores recorded" for an assessment with none', async () => {
    api.scores = [];
    wrap(<PracticalAssessments />);
    const row = (await screen.findByText('Bread Making')).closest('tr') as HTMLElement;
    fireEvent.click(within(row).getByText('View Scores'));
    expect(await screen.findByText('No scores recorded yet.')).toBeTruthy();
  });
});
