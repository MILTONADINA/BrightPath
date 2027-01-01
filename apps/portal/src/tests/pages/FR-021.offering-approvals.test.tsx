/**
 * Feature 89 FR-021 (J086): one person drafts, another publishes and confirms.
 * Everything is picked from a list of the acting school; nothing is typed.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import OfferingApprovalsPage from '@/pages/tertiary/offering-approvals/OfferingApprovalsPage';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));

const HREF = '/tertiary/offering-approvals';
const DRAFTS = '/university/course-offering-drafts';
const page = (items: unknown[]) => ({ data: { items, next_cursor: null, pagination: 'LIVE_KEYSET' } });

const offered = (ids: string[]) =>
  filterNavigation(
    buildNavigationItems(() => true, 'development'),
    { status: 'ready', admitted: new Set(ids), fetchedAtMs: Date.now() },
    { mode: 'development' },
  ).items.map((item) => item.href);

const LISTS: Record<string, unknown[]> = {
  [`${DRAFTS}/courses`]: [{ id: 'course-1', label: 'BIT101 Networks' }],
  [`${DRAFTS}/academic-years`]: [{ id: 'year-1', label: '2027' }],
  [DRAFTS]: [
    { id: 'draft-1', label: 'BIT102 Databases', revision: 2, written_by_me: false },
    { id: 'draft-2', label: 'BIT103 Security', revision: 1, written_by_me: true },
  ],
};

async function pick(name: RegExp, option: string) {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
}

describe('FR-021 offering approvals', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.get.mockImplementation(async (url: string) => page(LISTS[url] ?? []));
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <OfferingApprovalsPage />
      </QueryClientProvider>,
    );
  });

  it('offers the menu entry to a holder of either offering grant only', () => {
    expect(offered(['tertiary.course_offering.draft'])).toContain(HREF);
    expect(offered(['tertiary.course_offering.publish'])).toContain(HREF);
    expect(offered(['academic.timetable.manage'])).not.toContain(HREF);
  });

  it('reads every list for the acting school', async () => {
    await screen.findByText('BIT102 Databases');
    for (const [, options] of api.get.mock.calls) {
      expect(options).toEqual({ params: { organization_id: 'school-1' } });
    }
  });

  it('keeps one intent for one draft content after a lost answer and an undone edit', async () => {
    api.post.mockRejectedValue(new Error('lost'));
    await pick(/Published course/, 'BIT101 Networks');
    await pick(/Academic year/, '2027');
    const submit = screen.getByRole('button', { name: 'Draft offering' });
    fireEvent.click(submit);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    await pick(/Semester/, 'Semester 2');
    await pick(/Semester/, 'Semester 1');
    await waitFor(() => expect((submit as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(submit);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const [first, second] = api.post.mock.calls;
    expect(first[0]).toBe('/university/course-offerings');
    expect(second[1]).toEqual(first[1]);
    expect(first[1]).toMatchObject({ organization_id: 'school-1', university_course_id: 'course-1' });
  });

  it('publishes the version read and offers no publish on my own draft', async () => {
    api.post.mockResolvedValue({ data: {} });
    fireEvent.click(await screen.findByRole('button', { name: 'Publish: BIT102 Databases' }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${DRAFTS}/draft-1/publish`, {
        organization_id: 'school-1',
        expected_revision: 2,
        intent_id: expect.any(String),
      }),
    );
    expect(screen.queryByRole('button', { name: 'Publish: BIT103 Security' })).toBeNull();
    expect(screen.getByText('You wrote this draft. Another person publishes it.')).toBeTruthy();
  });
});
