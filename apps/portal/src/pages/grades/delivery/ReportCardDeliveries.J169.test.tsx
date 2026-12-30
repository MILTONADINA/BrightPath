/**
 * J169 (feature 31 FR-046, FR-047, FR-050, FR-051): the delivery policy and
 * delivery observation screen. Every id comes from a published list; a failed or
 * refused read is never shown as empty.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import {
  apiError,
  ok,
  renderSecurityOps as renderPage,
  UUID_RE,
} from '@/pages/support/security-ops/security-ops-test-utils';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
const students = vi.hoisted(() => ({ isError: false }));
vi.mock('@/hooks/useStudents', () => ({
  useStudents: () => ({
    data: students.isError
      ? undefined
      : [{ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', first_name: 'Test', last_name: 'Learner', admission_number: 'A1' }],
    isError: students.isError,
    refetch: vi.fn(),
  }),
}));

import ReportCardDeliveries from './ReportCardDeliveries';

const BASE = '/report-cards/deliveries';
const DRAFT = '66666666-6666-4666-8666-666666666666';
const ISSUE = '77777777-7777-4777-8777-777777777777';
const GUARDIAN = '88888888-8888-4888-8888-888888888888';
const policy = {
  id: DRAFT,
  channels: ['portal'],
  recipient_relationships: ['mother'],
  effective_from: '2027-01-01T00:00:00.000Z',
  effective_to: null,
};
const page = <T,>(items: T[]) => ok({ items, next_cursor: null, pagination: 'LIVE_KEYSET' });

function routes(path: string) {
  if (path === `${BASE}/policy-drafts`) return Promise.resolve(page([policy]));
  if (path === `${BASE}/policy-versions`)
    return Promise.resolve(page([{ ...policy, id: 'v', version_no: 3 }]));
  if (path === `${BASE}/observations`) return Promise.resolve(page([]));
  if (path === '/report-cards/issues')
    return Promise.resolve(ok({ items: [{ id: ISSUE, template_id: 'term', locale: 'en' }], next_cursor: null }));
  if (path.startsWith('/guardians/student/'))
    return Promise.resolve(ok([{ id: GUARDIAN, first_name: 'Test', last_name: 'Parent' }]));
  return Promise.reject(apiError(404, 'NOT_FOUND'));
}

const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

async function choose(label: string, option: RegExp) {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: label }));
  fireEvent.click(within(await screen.findByRole('listbox')).getByRole('option', { name: option }));
}

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  students.isError = false;
  mockGet.mockImplementation(routes);
  mockPost.mockResolvedValue(ok({}));
});

describe('J169 report-card delivery screen', () => {
  it('saves a policy draft with the stated values and a client intent', async () => {
    renderPage(<ReportCardDeliveries />);
    await screen.findByText('Version 3', { exact: false });
    type(/Channels/, 'portal, sms');
    type(/Relationships/, 'mother');
    type(/Effective from/, '2027-02-01T08:00');
    type('Reason', 'r');
    type('Evidence reference', 'e');
    type('Provenance', 'p');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [path, body] = mockPost.mock.calls[0];
    expect(path).toBe(`${BASE}/policy-drafts`);
    expect(body).toMatchObject({
      channels: ['portal', 'sms'],
      recipient_relationships: ['mother'],
      effective_from: new Date('2027-02-01T08:00').toISOString(),
      reason: 'r',
      evidence: 'e',
      provenance: 'p',
    });
    expect(body.intent_id).toMatch(UUID_RE);
    expect(body).not.toHaveProperty('effective_to');
  });

  it('publishes a listed draft after the latest published version', async () => {
    renderPage(<ReportCardDeliveries />);
    await screen.findByText('Version 3', { exact: false });
    type('Reason for publishing', 'r');
    type('Publication evidence reference', 'e');
    type('Publication provenance', 'p');
    fireEvent.click(screen.getByRole('button', { name: 'Publish as approver' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost.mock.calls[0][0]).toBe(`${BASE}/policy-versions`);
    expect(mockPost.mock.calls[0][1]).toMatchObject({ draft_id: DRAFT, base_version: 3 });
  });

  it('records an observation using only picked ids', async () => {
    renderPage(<ReportCardDeliveries />);
    await choose('Student', /Test Learner/);
    await choose('Issued report card', /term/);
    await choose('Guardian', /Test Parent/);
    await choose('Channel', /portal/);
    type('Observation reason', 'r');
    type('Observation evidence reference', 'e');
    type('Observation provenance', 'p');
    fireEvent.click(screen.getByRole('button', { name: 'Record observation' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    expect(mockPost.mock.calls[0]).toEqual([
      `${BASE}/observations`,
      expect.objectContaining({
        issue_id: ISSUE,
        recipient_guardian_id: GUARDIAN,
        channel: 'portal',
        state: 'PENDING',
      }),
    ]);
  });

  it('shows a failed read as a failure with a retry, never as empty', async () => {
    mockGet.mockImplementation(() => Promise.reject(apiError(500, 'INTERNAL')));
    renderPage(<ReportCardDeliveries />);
    expect((await screen.findAllByText('Could not load. Try again.')).length).toBeGreaterThan(0);
    expect(screen.queryByText('No drafts yet.')).not.toBeInTheDocument();
    expect(screen.queryByText('Nothing has been published yet.')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Try again' }).length).toBeGreaterThan(0);
  });

  it('says the release does not offer it when the operation is disabled', async () => {
    mockGet.mockRejectedValue(apiError(404, 'RELEASE.OPERATION.DISABLED'));
    renderPage(<ReportCardDeliveries />);
    expect(
      await screen.findByText("This is not available in your school's release."),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save draft' })).not.toBeInTheDocument();
  });

  it('does not offer students as none when their list failed', async () => {
    students.isError = true;
    renderPage(<ReportCardDeliveries />);
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
  });
});
