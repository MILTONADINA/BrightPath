/** G5.2 / INV-VERIFY-191: the course draft save. Real page, hook and client; transport stub only. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: state }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (operation: string) => operation === 'university.course.draft',
}));

import { structureWriter } from '@/lib/api/university/academic-structure';
import CourseCataloguePage from '@/pages/university/course-catalogue/CourseCataloguePage';

const answered = (status: number, data: unknown = {}) =>
  Object.assign(new Error('Request failed'), { isAxiosError: true, response: { status, data } });
const lost = Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK' });

async function fillDraft() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CourseCataloguePage />
    </QueryClientProvider>,
  );
  await screen.findByRole('option', { name: 'CS Computer Science' });
  for (const [label, value] of [
    ['Department', 'dept-1'], ['Course code', 'CSC303'], ['Course name', 'Networks'], ['Credits', '4'],
  ]) {
    fireEvent.change(screen.getByLabelText(label, { exact: false }), { target: { value } });
  }
}
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
const sent = (n: number) => state.post.mock.calls[n][1] as { intent_id: string };
/** The draft is still on screen: nothing was shown as saved. */
const stillHeld = () => expect(screen.getByLabelText('Course code', { exact: false })).toHaveValue('CSC303');

beforeEach(() => {
  state.post.mockReset();
  state.get.mockReset();
  state.get.mockImplementation(async (url: string) => {
    if (url.endsWith('/departments')) {
      return { data: { items: [{ id: 'dept-1', code: 'CS', name: 'Computer Science' }], next_cursor: null } };
    }
    if (url.endsWith('/drafts')) return { data: { items: [], next_cursor: null } };
    return { data: { items: [], next_cursor: null, counts: { published: 0, drafts: 0, retired: 0 } } };
  });
});

describe('FR-025 draft save receipt', () => {
  it.each([
    ['a 503', answered(503, { error: { code: 'SERVICE.UNAVAILABLE', message: 'Internal server error' } })],
    ['a 408', answered(408)],
    ['no answer', lost],
  ])('after %s says the outcome is unknown and repeats under the same intent', async (_name, failure) => {
    state.post.mockRejectedValueOnce(failure).mockResolvedValueOnce({ data: {} });
    await fillDraft();
    save();
    expect(await screen.findByRole('alert')).toHaveTextContent('It may have been saved');
    stillHeld();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save draft' })).toBeEnabled());
    save();
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(2));
    expect(sent(1).intent_id).toBe(sent(0).intent_id);
  });

  it('shows a coded 409 refusal in the server words and keeps the draft', async () => {
    state.post.mockRejectedValueOnce(
      answered(409, { error: { code: 'COURSE_CODE_IN_USE', message: 'This code is in use' } }),
    );
    await fillDraft();
    save();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('This code is in use');
    expect(alert).not.toHaveTextContent('may have been saved');
    stillHeld();
  });
});

describe('FR-025 one request for one act', () => {
  const draft = {
    id: 'draft-1', course_id: 'course-1', department_id: 'dept-1', code: 'CSC1', name: 'Networks',
    description: null, version: 1, revision: 1, credits: 3, lecture_hours: 0, lab_hours: 0,
    tutorial_hours: 0, written_by_me: true, can_discard: true,
  };
  const keyOf = (n: number) =>
    (state.post.mock.calls[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

  it('a discard with a lost answer is sent again under the same key, and a double press sends once', async () => {
    const pages = state.get.getMockImplementation()!;
    state.get.mockImplementation(async (url: string) =>
      url.endsWith('/drafts') ? { data: { items: [draft], next_cursor: null } } : pages(url));
    state.post.mockRejectedValueOnce(lost).mockResolvedValue({ data: {} });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <CourseCataloguePage />
      </QueryClientProvider>,
    );
    const button = await screen.findByRole('button', { name: 'Discard draft CSC1' });
    button.click();
    button.click();
    expect(await screen.findByRole('alert')).toHaveTextContent('It may have been saved');
    expect(state.post).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Discard draft CSC1' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Discard draft CSC1' }));
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(2));
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('two presses of one structure change send one request; a refused one keeps its key', async () => {
    const save = structureWriter();
    const change = { action: 'create', resource: 'faculties', parent: 'school-1', name: 'Science', code: 'SCI' } as const;
    state.post.mockRejectedValueOnce(answered(409)).mockResolvedValue({ data: {} });
    const [first, second] = await Promise.allSettled([save(change), save(change)]);
    expect([first.status, second.status]).toEqual(['rejected', 'rejected']);
    expect(state.post).toHaveBeenCalledTimes(1);
    await save(change);
    expect(keyOf(1)).toBe(keyOf(0));
    await save(change);
    expect(keyOf(2)).not.toBe(keyOf(0));
  });
});
