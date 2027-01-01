import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import LmsApprovals from '@/pages/record-screens/LmsApprovals';

const { request, school } = vi.hoisted(() => ({ request: vi.fn(), school: { id: 'school-1' } }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { request } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u' }, profile: { tenant_id: 't' }, getCurrentOrganizationId: () => school.id }),
}));

it('FR-009.d: the page drops one school\'s drafts before the next school answers', async () => {
  request.mockImplementation(({ params }) =>
    params.schoolId === 'school-1' && params.view === 'mine'
      ? Promise.resolve({
          data: {
            items: [{ id: 'd', draftNo: 1, status: 'waiting', reason: 'First school list', returnReason: null, entries: [] }],
            nextBefore: null,
            publishedVersion: 0,
          },
        })
      : new Promise(() => undefined));
  const view = render(<LmsApprovals />);
  expect(await screen.findByText(/First school list/)).toBeVisible();
  school.id = 'school-2';
  view.rerender(<LmsApprovals />);
  expect(screen.queryByText(/First school list/)).toBeNull();
});
