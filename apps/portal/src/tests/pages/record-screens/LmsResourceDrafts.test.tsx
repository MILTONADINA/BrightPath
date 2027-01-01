import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import LmsResourceDrafts from '@/pages/record-screens/LmsResourceDrafts';

const { request } = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { request } }));

it('FR-009.d: the author reads why a list came back, changes it and asks again', async () => {
  const returned = {
    id: 'draft-1', draftNo: 1, baseVersion: 0, state: 'published', status: 'returned',
    reason: 'Biology list', returnReason: 'Name the section', effectiveTo: '2028-01-01T00:00:00Z',
    entries: [{ host: 'library.example.org', path_prefix: '/biology' }], currentEntries: [],
  };
  request.mockResolvedValue({ data: { items: [returned], nextBefore: null, publishedVersion: 0 } });
  render(<LmsResourceDrafts schoolId="school-1" />);
  expect(await screen.findByText('Sent back: Name the section')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Start from list 1' }));
  fireEvent.change(screen.getByLabelText('Path 1'), { target: { value: '/biology/cells' } });
  fireEvent.change(screen.getByLabelText('Ends on'), { target: { value: '2028-01-01' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }));
  await screen.findByText('Sent for approval.');
  const post = request.mock.calls.map(([call]) => call).find((call) => String(call.method).toUpperCase() === 'POST');
  await waitFor(() => expect(post.data.entries[0]).toMatchObject({ path_prefix: '/biology/cells' }));
  expect(post.headers['Idempotency-Key']).toBe(post.data.intentId);
});

const posted = () =>
  request.mock.calls.map(([call]) => call).filter((call) => String(call.method).toUpperCase() === 'POST');

it('FR-009.d: an undone edit and a re-ticked check keep one intent', async () => {
  request.mockReset();
  request.mockImplementation(({ method }) =>
    String(method).toUpperCase() === 'GET'
      ? Promise.resolve({ data: { items: [], nextBefore: null, publishedVersion: 0 } })
      : Promise.reject({ response: { status: 503 } }));
  render(<LmsResourceDrafts schoolId="school-1" />);
  fireEvent.change(await screen.findByLabelText('Site 1'), { target: { value: 'library.example.org' } });
  fireEvent.change(screen.getByLabelText('Why this list'), { target: { value: 'Reading' } });
  fireEvent.change(screen.getByLabelText('Ends on'), { target: { value: '2028-01-01' } });
  const opened = screen.getByRole('checkbox', { name: 'I opened the link and it works' });
  const send = screen.getByRole('button', { name: 'Send for approval' });
  fireEvent.click(opened);
  fireEvent.click(send);
  await screen.findByText(/Not confirmed/);
  await waitFor(() => expect(send).toBeEnabled());
  fireEvent.click(opened);
  fireEvent.click(opened);
  fireEvent.change(screen.getByLabelText('Why this list'), { target: { value: 'Other' } });
  fireEvent.change(screen.getByLabelText('Why this list'), { target: { value: 'Reading' } });
  fireEvent.click(send);
  await waitFor(() => expect(posted()).toHaveLength(2));
  expect(posted()[1]).toEqual(posted()[0]);
});
