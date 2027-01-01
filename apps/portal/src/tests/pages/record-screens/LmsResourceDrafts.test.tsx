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
