/** G5.2 / INV-VERIFY-191: the course draft save. Real page, hook and client; transport stub only. */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: state }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (operation: string) => operation === 'university.course.draft',
}));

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
