import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { registerStepUpHandler } from '@/lib/web-session/step-up-broker';
import LmsGovernanceApprovals from '@/pages/record-screens/LmsGovernanceApprovals';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { request } }));
vi.mock('@/lib/web-session/session-mode', () => ({ isBffSessionMode: () => true }));

const draft = {
  id: 'draft-1', draftNo: 1, baseVersion: 0, state: 'published', status: 'waiting',
  reason: 'Biology list', returnReason: null, effectiveTo: '2028-01-01T00:00:00Z',
  entries: [{ host: 'library.example.org', path_prefix: '/biology' }], currentEntries: [],
};

beforeEach(() => {
  request.mockReset();
  request.mockImplementation(({ url, method, params }) => {
    if (String(method).toUpperCase() === 'GET' && url.includes('transfer'))
      return Promise.reject({ response: { status: 404 } });
    if (String(method).toUpperCase() === 'GET')
      return Promise.resolve({ data: { items: params.view === 'waiting' ? [draft] : [], nextBefore: null, publishedVersion: 0 } });
    return Promise.reject({ response: { status: 503 } });
  });
});

const posts = () => request.mock.calls.map(([call]) => call).filter((call) => String(call.method).toUpperCase() === 'POST');

it('FR-009.d: approves the draft read, with one intent across a lost answer', async () => {
  render(<LmsGovernanceApprovals schoolId="school-1" />);
  const approve = await screen.findByRole('button', { name: 'Approve' });
  expect(screen.queryByRole('region', { name: 'Upload size limits' })).toBeNull();
  fireEvent.click(approve);
  await screen.findByText(/Not confirmed/);
  await waitFor(() => expect(approve).toBeEnabled());
  fireEvent.click(approve);
  await waitFor(() => expect(posts()).toHaveLength(2));
  const [first, second] = posts();
  expect(first.data).toMatchObject({ schoolId: 'school-1', sourceRef: 'draft-1', baseVersion: 0 });
  expect(second).toEqual(first);
});

it('FR-009.d: sends back only with a reason', async () => {
  render(<LmsGovernanceApprovals schoolId="school-1" />);
  const button = await screen.findByRole('button', { name: 'Send back' });
  expect(button).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Why you send it back'), { target: { value: 'Name the section' } });
  fireEvent.click(button);
  await waitFor(() => expect(posts()).toHaveLength(1));
  expect(posts()[0].url).toContain('/drafts/draft-1/return');
  expect(posts()[0].data).toMatchObject({ reason: 'Name the section' });
});

it('FR-009.d: another school never shows the last school\'s draft', async () => {
  const view = render(<LmsGovernanceApprovals key="school-1" schoolId="school-1" />);
  await screen.findByRole('button', { name: 'Approve' });
  request.mockImplementation(() => new Promise(() => undefined));
  view.rerender(<LmsGovernanceApprovals key="school-2" schoolId="school-2" />);
  expect(screen.queryByText(/Biology list/)).toBeNull();
  expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
});
