/**
 * DepartmentAnalytics: coverage, department name and course count are real reads;
 * only the mean score has no backend operation.
 * INV-TRUTH-001, INV-TRUTH-015; features/feature-35-surface-contracts.md FR-008.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { axe } from 'jest-axe';
import type { ReactNode } from 'react';
import { DepartmentAnalytics } from '@/components/department-head/DepartmentAnalytics';

const h = vi.hoisted(() => ({ get: vi.fn(), tenant: 'tenant-1' }));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: h.get, post: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'hod-1', tenant_id: h.tenant } }),
}));
// jsdom has no layout, so the charts are replaced by the rows they are given.
vi.mock('recharts', () => {
  const Chart = (name: string) => ({ data }: { data: unknown }) => (
    <div data-testid={name}>{JSON.stringify(data)}</div>
  );
  return {
    ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
    BarChart: Chart('bar-chart'),
    LineChart: Chart('line-chart'),
    Bar: () => null, Line: () => null, XAxis: () => null, YAxis: () => null,
    CartesianGrid: () => null, Tooltip: () => null, Legend: () => null,
  };
});

const DEPARTMENT = '/hod/department';
const COVERAGE = '/hod/department/d-1/analytics/coverage';
const COURSES = '/hod/department/d-1/courses/list';

const rows = [
  { subject_code: 'BIO', planned_assessments: 4, completed_assessments: 3, coverage_percentage: 75 },
  { subject_code: 'CHEM', planned_assessments: 4, completed_assessments: 2, coverage_percentage: 50 },
];
// Five courses, two with assessments: the count cannot be derived from the coverage rows.
const courses = [{ id: 'c1' }, { id: 'c2' }, { id: 'c3' }, { id: 'c4' }, { id: 'c5' }];

type Answer = () => Promise<{ data: unknown }>;
const ok = (data: unknown): Answer => () => Promise.resolve({ data });
const never: Answer = () => new Promise(() => {});
const fail = (status: number): Answer => () =>
  Promise.reject(Object.assign(new Error('failed'), { isAxiosError: true, response: { status } }));

function answer(overrides: Record<string, Answer> = {}) {
  const table: Record<string, Answer> = {
    [DEPARTMENT]: ok({ id: 'd-1', name: 'Sciences' }),
    [COVERAGE]: ok(rows),
    [COURSES]: ok(courses),
    ...overrides,
  };
  h.get.mockImplementation((url: string) => (table[url] ?? fail(404))());
}

const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function mountScreen(client = newClient()) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/analytics']}>
        <main aria-label="Department analytics">
          <Routes>
            <Route path="/analytics" element={<DepartmentAnalytics />} />
            <Route path="/hod/dashboard" element={<h1>Department dashboard</h1>} />
          </Routes>
        </main>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const region = (name: string) => screen.getByRole('region', { name });
const requested = () => h.get.mock.calls.map(([url]) => url as string);

function expectMeanUnavailable() {
  expect(screen.getByRole('heading', { name: 'Department Analytics' })).toBeInTheDocument();
  expect(screen.queryByText('Subject Performance')).not.toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  const mean = region('Mean score');
  expect(mean).toHaveTextContent('Not available');
  expect(mean.textContent).not.toMatch(/\d/);
  expect(screen.getAllByText(/Not available/)).toHaveLength(1);
  expect(requested().filter((url) => url.includes('mean'))).toEqual([]);
}

async function expectAccessible(container: HTMLElement) {
  expect((await axe(container)).violations).toEqual([]);
}

async function expectKeyboardReturn() {
  const user = userEvent.setup();
  const link = screen.getByRole('link', { name: 'Back to department dashboard' });
  for (let i = 0; i < 4 && document.activeElement !== link; i += 1) await user.tab();
  expect(link).toHaveFocus();
  await user.keyboard('{Enter}');
  expect(await screen.findByRole('heading', { name: 'Department dashboard' })).toBeInTheDocument();
}

beforeEach(() => {
  h.get.mockReset();
  h.tenant = 'tenant-1';
});

describe('DepartmentAnalytics real reads', () => {
  it('shows the department name, coverage charts and table, and the course count from the backend', async () => {
    answer();
    const { container } = mountScreen();
    expect(await screen.findByRole('heading', { name: 'Sciences Department' })).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Assessment coverage by subject' });
    expect(within(table).getByRole('row', { name: 'BIO 4 3 75%' })).toBeInTheDocument();
    expect(within(table).getByRole('row', { name: 'CHEM 4 2 50%' })).toBeInTheDocument();
    expect(screen.getByTestId('bar-chart')).toHaveTextContent('"subject":"BIO","planned":4,"completed":3');
    expect(screen.getByTestId('line-chart')).toHaveTextContent('"percentage":50');
    await waitFor(() => expect(region('Courses')).toHaveTextContent('5'));
    expect(requested().sort()).toEqual([DEPARTMENT, COVERAGE, COURSES].sort());
    await expectAccessible(container);
    await expectKeyboardReturn();
  });

  it('shows Not available for the mean score only, and no figure the backend did not return', async () => {
    answer();
    mountScreen();
    await screen.findByRole('table', { name: 'Assessment coverage by subject' });
    expectMeanUnavailable();
    expect(screen.getAllByText(/^\d+(\.\d+)?%$/).map((node) => node.textContent)).toEqual(['75%', '50%']);
    expect(screen.queryByText(/Good|Needs Attention|On Track|Behind Schedule/)).not.toBeInTheDocument();
  });

  it('says the course count is a minimum when the read is at its row cap', async () => {
    answer({ [COURSES]: ok(Array.from({ length: 1000 }, (_, i) => ({ id: `c${i}` }))) });
    mountScreen();
    await waitFor(() => expect(region('Courses')).toHaveTextContent('At least 1000'));
  });
});

describe('DepartmentAnalytics loading, empty, error and refusal states', () => {
  it('announces department loading without a figure or an absence claim', async () => {
    answer({ [DEPARTMENT]: never });
    const { container } = mountScreen();
    expect(screen.getByRole('progressbar', { name: 'Loading department' })).toBeInTheDocument();
    expect(screen.queryByText('No department assigned.')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Courses' })).not.toBeInTheDocument();
    expectMeanUnavailable();
    await expectAccessible(container);
    await expectKeyboardReturn();
  });

  it('announces coverage and course loading without zeroes', async () => {
    answer({ [COVERAGE]: never, [COURSES]: never });
    const { container } = mountScreen();
    expect(await screen.findByRole('progressbar', { name: 'Loading assessment coverage' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Loading course count' })).toBeInTheDocument();
    expect(region('Courses').textContent).not.toMatch(/\d/);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    await expectAccessible(container);
    await expectKeyboardReturn();
  });

  it('says no department is assigned only after a successful empty answer', async () => {
    answer({ [DEPARTMENT]: ok(null) });
    const { container } = mountScreen();
    expect(await screen.findByText('No department assigned.')).toBeInTheDocument();
    expect(requested()).toEqual([DEPARTMENT]);
    expectMeanUnavailable();
    await expectAccessible(container);
    await expectKeyboardReturn();
  });

  it('shows empty coverage without charts, and a real zero course count', async () => {
    answer({ [COVERAGE]: ok([]), [COURSES]: ok([]) });
    const { container } = mountScreen();
    expect(await screen.findByText('No assessment coverage was returned for this department.')).toBeInTheDocument();
    await waitFor(() => expect(region('Courses')).toHaveTextContent('0'));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByTestId('bar-chart')).not.toBeInTheDocument();
    expect(screen.queryByText(/\d%/)).not.toBeInTheDocument();
    await expectAccessible(container);
    await expectKeyboardReturn();
  });

  it.each([
    ['department', DEPARTMENT, 'The department could not be loaded.', 'Retry department', 'Sciences Department'],
    ['coverage', COVERAGE, 'Assessment coverage could not be loaded.', 'Retry assessment coverage', '75%'],
    ['course count', COURSES, 'The course count could not be loaded.', 'Retry course count', '5'],
  ])('reports a failed %s read and retries it from the keyboard', async (_name, url, message, retry, value) => {
    answer({ [url]: fail(503) });
    const { container } = mountScreen();
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByText('No department assigned.')).not.toBeInTheDocument();
    expectMeanUnavailable();
    await expectAccessible(container);
    answer();
    const user = userEvent.setup();
    await user.tab();
    expect(screen.getByRole('button', { name: retry })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(await screen.findByText(value)).toBeInTheDocument();
    expect(screen.queryByText(message)).not.toBeInTheDocument();
  });

  it.each([
    ['department', 403, DEPARTMENT, 'You do not have access to the department.'],
    ['coverage', 403, COVERAGE, 'You do not have access to assessment coverage.'],
    ['course count', 403, COURSES, 'You do not have access to the course count.'],
    ['signed-out department', 401, DEPARTMENT, 'You do not have access to the department.'],
  ])('shows a refused %s read (%i) as a refusal with no retry', async (_name, status, url, message) => {
    answer({ [url]: fail(status) });
    const { container } = mountScreen();
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Retry/ })).not.toBeInTheDocument();
    expect(screen.queryByText('No department assigned.')).not.toBeInTheDocument();
    expect(screen.queryByText('No assessment coverage was returned for this department.')).not.toBeInTheDocument();
    await expectAccessible(container);
    await expectKeyboardReturn();
  });

  it('does not show a cached department of another school', async () => {
    answer();
    const client = newClient();
    client.setQueryData(['hod-department', 'hod-1'], { id: 'old', name: 'Previous school' });
    const first = mountScreen(client);
    expect(await screen.findByRole('heading', { name: 'Sciences Department' })).toBeInTheDocument();
    expect(screen.queryByText(/Previous school/)).not.toBeInTheDocument();
    first.unmount();
    h.tenant = 'tenant-2';
    answer({ [DEPARTMENT]: never });
    mountScreen(client);
    expect(screen.queryByRole('heading', { name: 'Sciences Department' })).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Loading department' })).toBeInTheDocument();
  });
});
