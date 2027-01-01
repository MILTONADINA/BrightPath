import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ResearchSupervisionPage from './ResearchSupervisionPage';
import { SupervisionCapacityGauge } from './SupervisionCapacityGauge';
import { PROJECT_ID, STAFF_ID, apiError, renderWithQuery, version } from './research-supervision.test-utils';

// Row US-77.2 (BP-BLUEPRINT-0606-AC-001) - Supervision view: assigned students,
// a capacity gauge with the rule version, and conflict warnings. The gauge shows
// the backend's versioned rule and load; a missing or undecided rule is pending,
// never a default. The assigned list is the relationship-scoped, keyset-paged
// route (FR-022), not the role-gated dashboard list.

const { post, get } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { post, get } }));
vi.mock('@/pages/academic/enrolment/useActingSchool', () => ({
  useActingSchool: () => ({ organizationId: 'school-1', personId: 'me', ownGrants: { isLoading: false } }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/lib/api/university/dashboards', () => ({ fetchDeptStaff: vi.fn().mockResolvedValue([]) }));

const OTHER_ID = '55555555-5555-4555-8555-555555555555';
const PROGRAMME_ID = '44444444-4444-4444-8444-444444444444';

function project(id: string, title: string) {
  return { id, title, status: 'proposal', proposal_version: 1, programme_id: PROGRAMME_ID, relationship_role: 'supervisor', proposal_date: null, submission_date: null };
}

function capacity(overrides: Record<string, unknown> = {}) {
  return {
    project_id: PROJECT_ID,
    supervisor_id: STAFF_ID,
    state: 'WITHIN_CAPACITY',
    rule: { id: 'rule-3', version: 3, capacity: 5, valid_from: '2026-01-01T00:00:00.000Z', valid_to: null },
    active_count: 2,
    remaining: 3,
    conflicts: { declared_with_student: false },
    as_of: '2026-11-12T09:00:00.000Z',
    ...overrides,
  };
}

describe('US-77.2 capacity gauge and assigned students', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
  });

  it('shows a loading state, then the rule version and the load against capacity with a text label', async () => {
    get.mockResolvedValue({ data: capacity() });
    renderWithQuery(<SupervisionCapacityGauge projectId={PROJECT_ID} />);
    expect(screen.getByRole('status', { name: /loading supervision capacity/i })).toBeInTheDocument();
    expect(await screen.findByText(/rule version 3: 2 of 5 supervision places used \(3 remaining\)/i)).toBeInTheDocument();
    expect(screen.getByText('Within capacity')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: /2 of 5 supervision places used/i })).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(`/university/research/${PROJECT_ID}/supervision-capacity`, expect.objectContaining({ params: {} }));
  });

  it('labels a full supervisor as capacity reached in words, not colour alone', async () => {
    get.mockResolvedValue({ data: capacity({ state: 'AT_CAPACITY', active_count: 5, remaining: 0 }) });
    renderWithQuery(<SupervisionCapacityGauge projectId={PROJECT_ID} supervisorId={STAFF_ID} />);
    expect(await screen.findByText('Capacity reached')).toBeInTheDocument();
    expect(screen.getByText(/has reached their capacity\. a new assignment will be refused/i)).toBeInTheDocument();
  });

  it('shows an undecided capacity as pending with the rule version and no number', async () => {
    get.mockResolvedValue({
      data: capacity({ state: 'CAPACITY_UNDECIDED', rule: { id: 'rule-3', version: 3, capacity: null, valid_from: '2026-01-01T00:00:00.000Z', valid_to: null }, remaining: null }),
    });
    renderWithQuery(<SupervisionCapacityGauge projectId={PROJECT_ID} />);
    expect(await screen.findByText(/pending: capacity not decided/i)).toBeInTheDocument();
    expect(screen.getByText(/supervision rule version 3 has no decided capacity/i)).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('shows RULE_MISSING as pending, never a five-to-ten default', async () => {
    get.mockResolvedValue({ data: capacity({ state: 'RULE_MISSING', rule: null, remaining: null }) });
    renderWithQuery(<SupervisionCapacityGauge projectId={PROJECT_ID} />);
    expect(await screen.findByText(/pending: no programme rule/i)).toBeInTheDocument();
    expect(screen.queryByText(/\b(5|10)\b.*places/i)).not.toBeInTheDocument();
  });

  it('warns about a declared conflict with the student', async () => {
    get.mockResolvedValue({ data: capacity({ conflicts: { declared_with_student: true } }) });
    renderWithQuery(<SupervisionCapacityGauge projectId={PROJECT_ID} />);
    expect(await screen.findByText(/conflict declared/i)).toBeInTheDocument();
  });

  it('shows the denied state naming the missing authority, and an error with retry', async () => {
    get.mockRejectedValueOnce(apiError(403, 'RESEARCH.AUTHORITY.MISSING', { pendingDecision: 'research.supervisor.assign' }));
    const { unmount } = renderWithQuery(<SupervisionCapacityGauge projectId={PROJECT_ID} supervisorId={OTHER_ID} />);
    expect(await screen.findByText(/access denied/i)).toBeInTheDocument();
    unmount();
    get.mockRejectedValueOnce(apiError(500, 'INTERNAL.ERROR'));
    renderWithQuery(<SupervisionCapacityGauge projectId={PROJECT_ID} />);
    expect(await screen.findByText(/could not load supervision capacity/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it('lists assigned students from the paged relationship route and loads the next page by cursor', async () => {
    get.mockImplementation((url: string, config?: { params?: Record<string, unknown> }) => {
      if (url.endsWith('/acts/projects')) return Promise.resolve({ data: { items: [], next_cursor: null } });
      if (url === '/university/research/supervision/assigned') {
        return config?.params?.cursor === PROJECT_ID
          ? Promise.resolve({ data: { items: [project(OTHER_ID, 'Second study')], limit: 25, next_cursor: null } })
          : Promise.resolve({ data: { items: [project(PROJECT_ID, 'First study')], limit: 25, next_cursor: PROJECT_ID } });
      }
      if (url.endsWith('/proposal-versions')) return Promise.resolve({ data: { items: [version(1)], limit: 100, offset: 0 } });
      if (url.endsWith('/supervision-capacity')) return Promise.resolve({ data: capacity() });
      return Promise.reject(apiError(404, 'RESOURCE.NOT_FOUND'));
    });
    const user = userEvent.setup();
    renderWithQuery(<ResearchSupervisionPage />);
    expect(await screen.findByRole('button', { name: /first study/i })).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/university/research/supervision/assigned', expect.objectContaining({ params: { limit: 25 } }));
    expect(get).not.toHaveBeenCalledWith('/university/research', expect.anything());
    await user.click(screen.getByRole('button', { name: /load more students/i }));
    expect(await screen.findByRole('button', { name: /second study/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /load more students/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /first study/i }));
    await user.click(await screen.findByRole('tab', { name: /supervisor/i }));
    expect(await screen.findByText(/rule version 3: 2 of 5 supervision places used/i)).toBeInTheDocument();
  });
});
