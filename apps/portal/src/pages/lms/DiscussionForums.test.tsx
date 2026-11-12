import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Row BP-BLUEPRINT-0650-001 (US-68.1 / FR-001). The page reads and writes only
// through backendApi; nothing here touches Supabase.
const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('@/hooks/queries/useClasses', () => ({
  useClasses: () => ({
    data: [{ id: 'class-7a', name: 'Class 7A' }],
    isLoading: false,
    error: null,
  }),
}));

import DiscussionForums from '@/pages/lms/DiscussionForums';

const ME = '66666666-6666-4666-8666-666666666666';
const FORUM = '55555555-5555-4555-8555-555555555555';

function forum(over: Record<string, unknown> = {}) {
  return {
    id: FORUM,
    organization_id: 'school-1',
    course_offering_id: null,
    class_id: 'class-7a',
    title: 'Class 7A forum',
    description: 'Weekly questions',
    lifecycle_state: 'draft',
    lifecycle_version: 1,
    created_by: ME,
    created_at: '2026-11-10T00:00:00.000Z',
    capabilities: { can_review: false, can_publish: false, can_manage: false },
    ...over,
  };
}

const page = (items: unknown[]) => ({ data: { items, next_cursor: null } });

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <DiscussionForums />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const denied = (code: string, status = 403) =>
  Object.assign(new Error(code), { response: { status, data: { error: { code } } } });

describe('BPB-LMS-FORUM-MODEL D4 joined journey', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('BP-BLUEPRINT-0650-AC-001: Create a forum and immediately read it without publication', async () => {
    // A participant lists forums: the draft is undiscoverable, the list is bounded.
    get.mockResolvedValueOnce(page([]));
    let view = renderPage();
    expect(screen.getByTestId('forum-list-loading')).toBeInTheDocument();
    expect(await screen.findByText('No forums yet.')).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/lms/forums', { params: { limit: 100 } });
    expect(get.mock.calls[0][1].params.limit).toBeLessThanOrEqual(100);
    expect(screen.getByTestId('forum-online-only')).toHaveTextContent(/unsaved drafts are lost/i);
    view.unmount();

    // The author sees the draft with a "Draft" chip and, without the
    // publication capability, no activation action at all.
    get.mockResolvedValueOnce(page([forum()]));
    view = renderPage();
    const card = (await screen.findByText('Class 7A forum')).closest('li') as HTMLElement;
    expect(within(card).getByText('Draft')).toBeInTheDocument();
    expect(within(card).queryByRole('button', { name: /reviewed|publish/i })).not.toBeInTheDocument();
    view.unmount();

    // A reviewed draft whose caller holds publish shows the action; the server
    // still decides, and its typed denial is shown without changing state.
    get.mockResolvedValue(
      page([forum({ lifecycle_state: 'reviewed', lifecycle_version: 2, capabilities: { can_review: false, can_publish: true, can_manage: false } })]),
    );
    post.mockRejectedValueOnce(denied('AUTH.CAPABILITY.REQUIRED'));
    view = renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));
    fireEvent.change(screen.getByLabelText(/reason/i), { target: { value: 'Ready for the class' } });
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Publish' }));
    expect(await screen.findByText('You do not have permission for this action.')).toBeInTheDocument();
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe(`/lms/forums/${FORUM}/publish`);
    expect(body).toEqual({ base_version: 2, reason: 'Ready for the class', intent_id: expect.any(String) });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(screen.getAllByText('Draft').length).toBeGreaterThan(0);
    view.unmount();

    // Creating a forum sends exactly one anchor (a class) with an intent and
    // an Idempotency-Key; course-offering anchors are not offered.
    get.mockResolvedValue(page([]));
    post.mockReset();
    post.mockResolvedValueOnce({ data: forum() });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /create forum/i }));
    const createDialog = screen.getByRole('dialog');
    expect(within(createDialog).getByText(/start as drafts/i)).toBeInTheDocument();
    expect(within(createDialog).getByLabelText('A course offering')).toBeDisabled();
    const submit = within(createDialog).getByRole('button', { name: 'Create draft' });
    expect(submit).toBeDisabled();
    fireEvent.change(within(createDialog).getByLabelText(/forum title/i), { target: { value: 'Class 7A forum' } });
    expect(submit).toBeDisabled();
    fireEvent.mouseDown(within(createDialog).getByRole('combobox', { name: /class/i }));
    fireEvent.click(await screen.findByRole('option', { name: 'Class 7A' }));
    expect(submit).not.toBeDisabled();
    fireEvent.click(submit);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [createPath, createBody, createConfig] = post.mock.calls[0];
    expect(createPath).toBe('/lms/forums');
    expect(createBody).toEqual({
      title: 'Class 7A forum',
      description: undefined,
      class_id: 'class-7a',
      intent_id: expect.any(String),
    });
    expect(createBody).not.toHaveProperty('course_offering_id');
    expect(createBody).not.toHaveProperty('lifecycle_state');
    expect(createConfig.headers['Idempotency-Key']).toBe(createBody.intent_id);
  });

  it('shows an error Alert when the list cannot be loaded', async () => {
    get.mockRejectedValueOnce(denied('INTERNAL.ERROR', 500));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be loaded/i);
  });

  it('reuses the same intent when a failed create is retried', async () => {
    get.mockResolvedValue(page([]));
    post.mockRejectedValueOnce(denied('INTERNAL.ERROR', 500)).mockResolvedValueOnce({ data: forum() });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /create forum/i }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/forum title/i), { target: { value: 'Retry forum' } });
    fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: /class/i }));
    fireEvent.click(await screen.findByRole('option', { name: 'Class 7A' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create draft' }));
    await screen.findByText('Something went wrong. Please try again.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create draft' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
  });
});
