/**
 * Feature 77 FR-040 (J012, J013, J014): a person who holds only the grant is
 * offered the page in the menu and completes the act by picking, never typing an
 * id; a person without the grant is offered nothing and sees no assign list.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import { emittable } from '@/tests/support/capability-stand-in';
import {
  apiError,
  lastPost,
  renderWithQuery,
  UUID_PATTERN,
} from '../research-supervision/research-supervision.test-utils';
import ResearchSupervisionPage from '../research-supervision/ResearchSupervisionPage';
import ResearchExaminationPage from './ExaminationPage';
import { actList, EXAMINER, pick, PROJECT, SCHOOL, SOURCE_REF } from './examination-test-support';

const { get, post, school } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  school: { id: '' },
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/pages/academic/enrolment/useActingSchool', () => ({
  useActingSchool: () => ({
    organizationId: school.id,
    personId: 'me',
    ownGrants: { isLoading: false },
  }),
}));

function menuOf(grants: string[]): string[] {
  const projection = {
    status: 'ready' as const,
    admitted: emittable(grants),
    fetchedAtMs: Date.now(),
  };
  const shown: string[] = [];
  addBoundScreenNavItems(
    (item) => shown.push(item.href),
    (route) => routeAdmittedByGrant(route, projection)
  );
  return shown.filter((href) => href.startsWith('/university/research/'));
}

const page = (items: unknown[]) => ({ data: { items, next_cursor: null } });
const project = { id: PROJECT, label: 'Soil study', proposal_version: 2 };

beforeEach(() => {
  school.id = SCHOOL;
  get.mockReset();
  post.mockReset();
  get.mockImplementation(async (url: string, config?: { params?: Record<string, string> }) => {
    if (url.endsWith('/acts/projects')) return page([project]);
    if (url.endsWith('/people')) {
      return config?.params?.act === 'supervisor'
        ? page([{ id: EXAMINER, label: 'Dr Supervisor' }])
        : actList(url, config?.params);
    }
    if (url.endsWith('/records')) return actList(url, config?.params);
    if (url.endsWith('/supervision/assigned')) return page([]);
    throw apiError(404, 'RESOURCE.NOT_FOUND');
  });
});

describe('FR-040 from the menu to the finished act', () => {
  it('J012: the assigner picks the project and the supervisor and assigns', async () => {
    expect(menuOf(['university.research_supervisor_assignment.record:APPROVE'])).toEqual([
      '/university/research/supervision',
    ]);
    post.mockResolvedValueOnce({
      data: { id: 'a1', role: 'supervisor', rule_version: 1, proposal_version: 2 },
    });
    const user = userEvent.setup();
    renderWithQuery(<ResearchSupervisionPage />);
    await user.click(await screen.findByText('Soil study'));
    await user.click(screen.getByRole('button', { name: /assign supervisor to soil study/i }));
    await pick(/^supervisor/i, /dr supervisor/i);
    await user.type(screen.getByLabelText(/reason for this assignment/i), 'Same field');
    await user.click(screen.getByRole('button', { name: /^assign$/i }));

    const sent = lastPost(post);
    expect(sent.url).toBe(`/university/research/${PROJECT}/supervisors`);
    expect(sent.body).toMatchObject({ supervisor_id: EXAMINER, proposal_version: 2 });
    expect(sent.headers['Idempotency-Key']).toMatch(UUID_PATTERN);
    expect(await screen.findByText(/bound to proposal version 2/i)).toBeInTheDocument();
  });

  it('J013: the appointer picks the project and the examiner; a step-up keeps the intent', async () => {
    expect(menuOf(['university.research_examiner_appointment.record:APPROVE'])).toEqual([
      '/university/research/examination',
    ]);
    post.mockRejectedValue(apiError(403, 'AUTH.MFA.REQUIRED'));
    renderWithQuery(<ResearchExaminationPage />);
    await pick(/research project/i, /soil study/i);
    await pick(/^examiner/i, /dr examiner/i);
    const appoint = async (times: number) => {
      fireEvent.click(screen.getByRole('button', { name: /check and appoint/i }));
      fireEvent.click(screen.getByRole('button', { name: /^appoint$/i }));
      await waitFor(() => expect(post).toHaveBeenCalledTimes(times));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    };
    await appoint(1);
    await appoint(2);
    expect(lastPost(post).url).toBe(`/university/research/${PROJECT}/examiners`);
    expect(lastPost(post).body.intent_id).toBe(
      (post.mock.calls[0][1] as { intent_id: string }).intent_id
    );
    expect(get).toHaveBeenCalledWith('/university/research/acts/projects', {
      params: { organization_id: SCHOOL, act: 'examination' },
    });
  });

  it('J014: the result issuer picks the project and the record each reason rests on', async () => {
    expect(menuOf(['university.research_result.issue:APPROVE'])).toEqual([
      '/university/research/examination',
    ]);
    post.mockResolvedValueOnce({
      data: { id: 'r1', version: 1, outcome_label: 'Approved', award_projection: 'unknown' },
    });
    renderWithQuery(<ResearchExaminationPage />);
    await pick(/research project/i, /soil study/i);
    fireEvent.click(screen.getByRole('button', { name: /^result/i }));
    fireEvent.change(screen.getByLabelText(/^outcome/i), { target: { value: 'Approved' } });
    const reason = screen.getByLabelText(/^reason 1/i, {
      selector: 'section[aria-labelledby="result-heading"] textarea',
    });
    fireEvent.change(reason, { target: { value: 'Met the standard' } });
    await pick(/source for reason 1/i, /examination decision pass/i);
    fireEvent.click(screen.getByRole('button', { name: /issue result/i }));
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /issue result/i })
    );

    await waitFor(() => expect(screen.getByText(/result issued: version 1/i)).toBeInTheDocument());
    expect(lastPost(post).body).toMatchObject({
      reasons: [{ text: 'Met the standard', source_ref: SOURCE_REF }],
    });
  });

  it('a person without the grant is offered no entry and no assign list', async () => {
    expect(menuOf([])).toEqual([]);
    get.mockImplementation(async (url: string) => {
      if (url.endsWith('/supervision/assigned')) return page([]);
      throw apiError(403, 'RESEARCH.AUTHORITY.MISSING');
    });
    renderWithQuery(<ResearchSupervisionPage />);
    expect(
      await screen.findByText(/no research students are assigned to you/i)
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: /assign a supervisor/i })).not.toBeInTheDocument()
    );
  });
});
