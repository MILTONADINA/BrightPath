import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ResearchSupervisionPage from './ResearchSupervisionPage';
import { PROJECT_ID, STAFF_ID, apiError, renderWithQuery, version } from './research-supervision.test-utils';

// Row US-77.2 (BP-BLUEPRINT-0596-AC-001, BP-BLUEPRINT-0606-AC-001): every
// proposal version is kept; a supervisor is assigned only when qualified,
// conflict-free and within capacity, bound to the examined version.

const { post, get, online, staffId, school } = vi.hoisted(() => ({
  school: { id: 'school-1' as string | null },
  post: vi.fn(),
  get: vi.fn(),
  online: { value: true },
  staffId: '22222222-2222-4222-8222-222222222222',
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { post, get } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));
vi.mock('@/pages/academic/enrolment/useActingSchool', () => ({
  useActingSchool: () => ({ organizationId: school.id, personId: 'me', ownGrants: { isLoading: false } }),
}));

const PROJECT = { id: PROJECT_ID, title: 'Soil salinity in coastal farms', status: 'proposal', proposal_version: 1, programme_id: '44444444-4444-4444-8444-444444444444', relationship_role: 'supervisor', proposal_date: null, submission_date: null };

function routeGets(versions = [version(1), version(2)]) {
  get.mockImplementation((url: string) => {
    if (url.endsWith('/people')) return Promise.resolve({ data: { items: [{ id: staffId, label: 'ada@uni.test' }], next_cursor: null } });
    if (url.endsWith('/acts/projects')) return Promise.resolve({ data: { items: [], next_cursor: null } });
    if (url === '/university/research/supervision/assigned') return Promise.resolve({ data: { items: [PROJECT], limit: 25, next_cursor: null } });
    if (url.endsWith('/proposal-versions')) return Promise.resolve({ data: { items: versions, limit: 100, offset: 0 } });
    if (url.endsWith('/supervision-capacity'))
      return Promise.resolve({
        data: {
          project_id: PROJECT_ID,
          supervisor_id: STAFF_ID,
          state: 'WITHIN_CAPACITY',
          rule: { id: 'rule-1', version: 2, capacity: 4, valid_from: '2026-01-01T00:00:00.000Z', valid_to: null },
          active_count: 1,
          remaining: 3,
          conflicts: { declared_with_student: false },
          as_of: '2026-11-12T09:00:00.000Z',
        },
      });
    if (url.endsWith('/proposal-versions/1')) return Promise.resolve({ data: version(1) });
    return Promise.reject(apiError(404, 'RESOURCE.NOT_FOUND'));
  });
}

describe('US-77.2 versioned proposals and conflict-checked supervisors', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
    school.id = 'school-1';
    online.value = true;
  });

  it('shows a loading skeleton, then the assigned students', async () => {
    routeGets();
    renderWithQuery(<ResearchSupervisionPage />);
    expect(screen.getByRole('status', { name: /loading assigned students/i })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /soil salinity in coastal farms/i })).toBeInTheDocument();
  });

  it('shows the empty state when no students are assigned', async () => {
    school.id = null; // the assigned list alone; the assign section has its own test
    get.mockResolvedValueOnce({ data: [] });
    renderWithQuery(<ResearchSupervisionPage />);
    expect(await screen.findByText(/no research students are assigned to you/i)).toBeInTheDocument();
  });

  it('shows a denied page when the list is refused', async () => {
    school.id = null; // the assigned list alone; the assign section has its own test
    get.mockRejectedValueOnce(apiError(403, 'AUTH.FORBIDDEN'));
    renderWithQuery(<ResearchSupervisionPage />);
    expect(await screen.findByText(/access denied/i)).toBeInTheDocument();
  });

  it('shows an error with the correlation id when the list fails', async () => {
    school.id = null; // the assigned list alone; the assign section has its own test
    get.mockRejectedValueOnce(apiError(500, 'INTERNAL_SERVER_ERROR', null, 'corr-77'));
    renderWithQuery(<ResearchSupervisionPage />);
    expect(await screen.findByText(/correlation id: corr-77/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
  });

  it('keeps every proposal version readable and marks superseded ones in words', async () => {
    routeGets();
    const user = userEvent.setup();
    renderWithQuery(<ResearchSupervisionPage />);
    await user.click(await screen.findByRole('button', { name: /soil salinity/i }));
    const list = await screen.findByRole('list', { name: /proposal versions/i });
    expect(list).toHaveTextContent('Version 2');
    expect(list).toHaveTextContent('Current');
    expect(list).toHaveTextContent('Superseded');
    await user.click(screen.getByRole('button', { name: /read version 1/i }));
    await waitFor(() => expect(get).toHaveBeenCalledWith(`/university/research/${PROJECT_ID}/proposal-versions/1`, expect.anything()));
    expect(await screen.findByText(/content digest:/i)).toBeInTheDocument();
  });

  it('assigns against the current version and lists the recorded assignment with its rule version', async () => {
    routeGets();
    post.mockResolvedValueOnce({
      data: { id: 'asg-1', project_id: PROJECT_ID, supervisor_id: STAFF_ID, role: 'co_supervisor', valid_from: '2026-11-12T10:00:00.000Z', valid_to: null, rule_version: 7, proposal_version: 2 },
    });
    const user = userEvent.setup();
    renderWithQuery(<ResearchSupervisionPage />);
    await user.click(await screen.findByRole('button', { name: /soil salinity/i }));
    await user.click(await screen.findByRole('tab', { name: /supervisor/i }));
    await user.click(await screen.findByRole('button', { name: /assign a supervisor/i }));
    expect(await screen.findByText(/binds proposal version 2/i)).toBeInTheDocument();
    await user.click(screen.getByRole('combobox', { name: /supervisor/i }));
    await user.click(await screen.findByRole('option', { name: 'ada@uni.test' }));
    await user.click(screen.getByRole('radio', { name: /co-supervisor/i }));
    await user.type(screen.getByLabelText(/reason for this assignment/i), 'Statistics co-supervision');
    await user.click(screen.getByRole('button', { name: /^assign$/i }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][1]).toMatchObject({ proposal_version: 2, role: 'co_supervisor' });
    await user.click(screen.getByRole('button', { name: /close/i }));
    expect(await screen.findByRole('list', { name: /assignments recorded in this session/i })).toHaveTextContent('rule version 7');
  });

  it('shows the offline banner and disables assignment while offline', async () => {
    online.value = false;
    routeGets();
    const user = userEvent.setup();
    renderWithQuery(<ResearchSupervisionPage />);
    expect(screen.getByText(/you are offline/i)).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: /soil salinity/i }));
    await user.click(await screen.findByRole('tab', { name: /supervisor/i }));
    expect(await screen.findByRole('button', { name: /assign a supervisor/i })).toBeDisabled();
  });
});
