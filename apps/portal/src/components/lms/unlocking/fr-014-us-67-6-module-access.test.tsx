import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Rows FR-014 and US-67.6 (BP-BLUEPRINT-0662-001): the course-scoped Module
// access section (mounted in DiscussionForums, open question OQ-67-P6) renders
// the server's unlock state for the selected course; the prerequisite editor,
// override dialog and override history render only when the unlock-state read
// lists the exact capability (deny by default); the editor is seeded from
// GET prerequisites (graph_version is its compare-and-set base); the override
// dialog is keyboard operable and returns focus to its trigger.

const { get, post, put } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post, put } }));

import { ModuleAccessSection } from './ModuleAccessSection';

const COURSE = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const SCHOOL = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const COURSES = [{ id: COURSE, label: 'Form 2 Biology' }];

function unlockState(caps?: string[]) {
  return {
    course_id: COURSE,
    graph_version: 3,
    modules: [
      { module_id: A, unlocked: false, blocked_by: [B] },
      { module_id: B, unlocked: true, blocked_by: [] },
    ],
    ...(caps ? { viewer_capabilities: caps } : {}),
  };
}

function serve(caps?: string[]) {
  get.mockImplementation((url: string) => {
    if (url === `/lms/courses/${COURSE}/unlock-state`) return Promise.resolve({ data: unlockState(caps) });
    if (url === `/lms/courses/${COURSE}/prerequisites`) {
      return Promise.resolve({ data: { course_id: COURSE, organization_id: SCHOOL, graph_version: 3, edges: [{ module_id: A, requires_module_id: B }], saved_by: null, saved_at: null } });
    }
    if (url === `/lms/courses/${COURSE}/overrides`) {
      return Promise.resolve({
        data: {
          items: [
            { id: 'o-2', kind: 'prerequisite', module_id: A, learner_id: null, corrected_version: 2, reason: 'Edge added in error', actor_id: 'staff-1', supersedes_id: 'o-1-prior', created_at: '2026-11-10T09:00:00.000Z' },
          ],
          next_cursor: null,
        },
      });
    }
    return Promise.reject(new Error(`unexpected ${url}`));
  });
}

function withClient(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function chooseCourse() {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: /course/i }));
  fireEvent.click(screen.getByRole('option', { name: 'Form 2 Biology' }));
}

function calledPaths(): string[] {
  return get.mock.calls.map((c) => c[0] as string);
}

describe('FR-014 / US-67.6 module access section', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    put.mockReset();
  });

  it('renders nothing without a course and reads nothing before a course is chosen', () => {
    const { container } = withClient(<ModuleAccessSection courses={[]} organizationId={SCHOOL} />);
    expect(container).toBeEmptyDOMElement();
    withClient(<ModuleAccessSection courses={COURSES} organizationId={SCHOOL} />);
    expect(get).not.toHaveBeenCalled();
  });

  it('shows the server unlock state and no staff control when the server lists no capability', async () => {
    serve();
    withClient(<ModuleAccessSection courses={COURSES} organizationId={SCHOOL} />);
    chooseCourse();
    expect(await screen.findByText(/locked — complete first/i)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(`/lms/courses/${COURSE}/unlock-state`, { params: { organization_id: SCHOOL } });
    expect(screen.queryByRole('button', { name: /correct unlocking/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save prerequisites/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/override history/i)).not.toBeInTheDocument();
    expect(calledPaths()).not.toContain(`/lms/courses/${COURSE}/prerequisites`);
    expect(calledPaths()).not.toContain(`/lms/courses/${COURSE}/overrides`);
  });

  it('ignores role labels and wildcards in the capability list', async () => {
    serve(['teacher', 'lms.unlocking.*', 'admin']);
    withClient(<ModuleAccessSection courses={COURSES} organizationId={SCHOOL} />);
    chooseCourse();
    await screen.findByText(/locked — complete first/i);
    expect(screen.queryByRole('button', { name: /correct unlocking/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save prerequisites/i })).not.toBeInTheDocument();
  });

  it('seeds the editor from GET prerequisites and saves against that graph version', async () => {
    serve(['lms.unlocking.graph.write']);
    put.mockResolvedValueOnce({ data: { graph_version: 4, course_id: COURSE } });
    withClient(<ModuleAccessSection courses={COURSES} organizationId={SCHOOL} />);
    chooseCourse();
    expect(await screen.findByText(/editing version 3/i)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(`/lms/courses/${COURSE}/prerequisites`, { params: { organization_id: SCHOOL } });
    const list = screen.getByRole('list', { name: 'Prerequisites' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /save prerequisites/i }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    const [path, body, config] = put.mock.calls[0];
    expect(path).toBe(`/lms/courses/${COURSE}/prerequisites`);
    expect(body).toMatchObject({ base_version: 3, organization_id: SCHOOL, edges: [{ module_id: A, requires_module_id: B }] });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('opens the override dialog from the keyboard, returns focus, and shows retained history', async () => {
    serve(['lms.unlocking.override']);
    withClient(<ModuleAccessSection courses={COURSES} organizationId={SCHOOL} />);
    chooseCourse();
    expect(await screen.findByText(/replaces an earlier override/i)).toBeInTheDocument();
    expect(screen.getByText(/corrected to version 2/i)).toBeInTheDocument();
    expect(screen.getByText('Reason: Edge added in error')).toBeInTheDocument();
    expect(screen.queryByText(/staff-1/)).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith(`/lms/courses/${COURSE}/overrides`, {
      params: { organization_id: SCHOOL, limit: 25 },
    });
    const [trigger] = screen.getAllByRole('button', { name: /correct unlocking/i });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: /record override/i })).toBeDisabled();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(post).not.toHaveBeenCalled();
  });

  it('FR-014.a sends the latest completion-evidence version its author saw', async () => {
    serve(['lms.unlocking.override']);
    post.mockResolvedValue({ data: { override_id: 'o-3', supersedes_id: null } });
    withClient(<ModuleAccessSection courses={COURSES} organizationId={SCHOOL} />);
    chooseCourse();
    fireEvent.click((await screen.findAllByRole('button', { name: /correct unlocking/i }))[0]);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('radio', { name: /completion-evidence version/i }));
    const type = (label: RegExp, value: string) => fireEvent.change(within(dialog).getByRole('textbox', { name: label }), { target: { value } });
    fireEvent.change(within(dialog).getByRole('spinbutton', { name: /corrected completion-evidence version/i }), { target: { value: '1' } });
    type(/learner profile id/i, A);
    type(/reason/i, 'Marked in error');
    const record = within(dialog).getByRole('button', { name: /record override/i });
    expect(record).toBeDisabled();
    fireEvent.change(within(dialog).getByRole('spinbutton', { name: /latest version you have seen/i }), { target: { value: '2' } });
    fireEvent.click(record);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][1]).toMatchObject({ kind: 'completion', corrected_version: 1, seen_evidence_version: 2 });
  });

  it('asks for a school instead of reading when the account has none', () => {
    serve(['lms.unlocking.override']);
    withClient(<ModuleAccessSection courses={COURSES} organizationId={null} />);
    chooseCourse();
    expect(screen.getByText(/module access needs a school/i)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});
