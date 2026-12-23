/**
 * BP-ACADEMIC-COHORT-001 (feature 31 FR-005): the cohort screen publishes a
 * cohort into one published calendar version with a level code and capacity,
 * exactly as backend/openapi.json declares, reads the `{ success, data }`
 * envelope, and shows the server's refusal of an invalid level unchanged.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { axe, toHaveNoViolations } from 'jest-axe';
import { emittable } from '@/tests/support/capability-stand-in';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (url: string, ...args: unknown[]) => url === '/academic/calendar-years'
      ? Promise.resolve(envelope({ data: [{ id: YEAR, name: '2027', start_date: '2027-01-04', end_date: '2027-11-26', is_current: true }], meta: { limit: 100, hasMore: false } }))
      : url === '/academic/calendars'
      ? Promise.resolve(envelope({ data: [{ id: CALENDAR, academic_year_id: YEAR, version_no: 1, status: 'published', terms: [] }], meta: { limit: 50, hasMore: false } }))
      : url === '/academic/level-structures/in-force'
      ? Promise.resolve(envelope({ on_date: '2027-01-04', version: { levels: [{ code: 'G7', name: 'Grade 7', ordinal: 1 }] } }))
      : mockGet(url, ...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
// The pickers ask for a list only while the projection admits its capability.
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => '50000000-0000-4000-8000-000000000001' }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (operation: string) =>
    emittable(['BP-ACADEMIC-CALENDAR-001', 'BP-ACADEMIC-COHORT-001', 'BP-ACADEMIC-LEVEL-001']).has(operation),
}));

// The enrolment section (FR-039) shows nothing until a projection admits it.
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'loading' }),
}));

import CohortVersionsPage from './CohortVersionsPage';

expect.extend(toHaveNoViolations);

const CALENDAR = '7a000000-0000-4000-8000-000000000001';
const YEAR = '5e1f0003-0000-4000-8000-000000000001';
const envelope = <T,>(data: T) => ({ data: { success: true, data } });
const cohort = {
  id: '7c000000-0000-4000-8000-000000000001',
  cohort_key: '7c000000-0000-4000-8000-0000000000aa',
  version_no: 1,
  calendar_version_id: CALENDAR,
  name: 'Grade 7 East',
  level_code: 'G7',
  capacity: 30,
  status: 'published',
  published_at: '2026-11-26T09:00:00.000Z',
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <CohortVersionsPage />
    </QueryClientProvider>,
  );
}

async function fillForm(user: ReturnType<typeof userEvent.setup>, capacity = '30') {
  await user.click(await screen.findByRole('combobox', { name: 'Academic year' }));
  await user.click(await screen.findByRole('option', { name: /^2027/ }));
  await user.click(await screen.findByRole('combobox', { name: 'Published calendar version' }));
  await user.click(await screen.findByRole('option', { name: /^Version 1/ }));
  await user.type(screen.getByLabelText('Cohort name'), 'Grade 7 East');
  await user.click(await screen.findByRole('combobox', { name: 'Grade level' }));
  await user.click(await screen.findByRole('option', { name: /^Grade 7/ }));
  await user.type(screen.getByLabelText('Capacity'), capacity);
  await user.click(screen.getByRole('button', { name: 'Publish cohort' }));
}

describe('BP-ACADEMIC-COHORT-001 cohort versions screen', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('BP-ACADEMIC-COHORT-001: lists the published cohorts from GET /academic/cohorts with no axe violations', async () => {
    mockGet.mockResolvedValue(envelope({ data: [cohort], meta: { limit: 50, hasMore: false, nextCursor: null } }));
    const { container } = renderPage();
    const table = await screen.findByRole('table', { name: 'Published cohorts' });
    expect(table).toHaveTextContent('Grade 7 East');
    expect(table).toHaveTextContent(cohort.id);
    expect(mockGet).toHaveBeenCalledWith('/academic/cohorts', { params: { limit: 50 } });
    expect(await axe(container)).toHaveNoViolations();
  });

  it('BP-ACADEMIC-COHORT-001: publishes one cohort with POST /academic/cohorts and confirms its version', async () => {
    const user = userEvent.setup();
    mockGet.mockResolvedValue(envelope({ data: [], meta: { limit: 50, hasMore: false, nextCursor: null } }));
    mockPost.mockResolvedValue(envelope(cohort));
    renderPage();
    expect(await screen.findByText('No published cohorts yet.')).toBeInTheDocument();
    await fillForm(user);
    expect(await screen.findByText('Cohort Grade 7 East published as version 1.')).toBeInTheDocument();
    expect(mockPost).toHaveBeenCalledWith('/academic/cohorts', {
      intent_id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      calendar_version_id: CALENDAR,
      name: 'Grade 7 East',
      level_code: 'G7',
      capacity: 30,
    });
  });

  it('BP-ACADEMIC-COHORT-001: refuses a capacity outside 1..5000 before sending anything', async () => {
    const user = userEvent.setup();
    mockGet.mockResolvedValue(envelope({ data: [], meta: { limit: 50, hasMore: false, nextCursor: null } }));
    renderPage();
    await screen.findByText('No published cohorts yet.');
    await fillForm(user, '0');
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter a capacity from 1 to 5000.');
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('BP-ACADEMIC-COHORT-001: shows the server refusal of a level that is not an active grade level of this school', async () => {
    const user = userEvent.setup();
    mockGet.mockResolvedValue(envelope({ data: [], meta: { limit: 50, hasMore: false, nextCursor: null } }));
    mockPost.mockRejectedValue({
      response: {
        status: 422,
        data: { error: { code: 'ACADEMIC_COHORT_LEVEL_INVALID', message: 'This level is not an active grade level of this school.' } },
      },
    });
    renderPage();
    await screen.findByText('No published cohorts yet.');
    await fillForm(user);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Check the details');
    expect(alert).toHaveTextContent('This level is not an active grade level of this school.');
  });
});
