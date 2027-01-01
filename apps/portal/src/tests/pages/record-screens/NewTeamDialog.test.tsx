/**
 * J095 "New team" (feature-03 FR-024/FR-025, AC-D.4): the form keeps one
 * intent id per content — a retry after a lost response or a second-factor
 * step, trimmed whitespace and an undone edit still answer with the first
 * team, and different content gets a new id. The coach is picked by name
 * from the staff of the acting school; no reference is a typed identifier.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ request: vi.fn(), create: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { request: state.request } }));

import { NAV_ALSO_ADMITS } from '@/components/navigation/capability-projection/navOperationBindings';
import LearnerRecordsPage from '@/pages/record-screens/LearnerRecordsPage';
import { NewTeamDialog } from '@/pages/record-screens/NewTeamDialog';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function openDialog() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <NewTeamDialog open online onClose={vi.fn()} />
    </QueryClientProvider>,
  );
}

function fill(name = 'Eagles', sport = 'football') {
  fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: name } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Sport' }), { target: { value: sport } });
}

let sent = 0;
/** Presses the button and answers what that press sent. */
async function submit(): Promise<Record<string, unknown>> {
  const button = await screen.findByRole('button', { name: 'Create team' });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  sent += 1;
  await waitFor(() => expect(state.create).toHaveBeenCalledTimes(sent));
  return state.create.mock.calls[sent - 1][0] as Record<string, unknown>;
}
const refused = (status: number, message: string) =>
  Object.assign(new Error(message), { response: { status, data: { message } } });

beforeEach(() => {
  state.request.mockReset();
  sent = 0;
  state.create.mockReset();
  // The first answers are lost on the way: the form stays open.
  state.create.mockRejectedValue(new Error('Network Error'));
  // The server answers the search: a name only appears after it is searched,
  // exactly like the record screens (FR-022).
  state.request.mockImplementation(
    async ({ url, method, params, data }: { url: string; method: string; params: Record<string, string | undefined>; data?: unknown }) => {
      if (method === 'POST' && url === '/activities/sports/teams') return state.create(data);
      if (params.q) {
        return { data: { data: [{ id: 'p-500', display_name: 'Zawadi Mwl', position: 'Coach' }], meta: { nextCursor: null } } };
      }
      return { data: { data: [], meta: { nextCursor: null } } };
    },
  );
});

describe('the New team form', () => {
  it('sends trimmed content and keeps one intent id per content, including an undone edit', async () => {
    openDialog();
    fill('  Eagles  ', ' football ');
    const first = await submit();
    expect(first).toMatchObject({ name: 'Eagles', sport: 'football', season: undefined, coach_id: undefined });
    expect(first.intent_id).toMatch(UUID);

    expect((await submit()).intent_id).toBe(first.intent_id); // a retry after a lost answer

    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Eagles II' } });
    expect((await submit()).intent_id).not.toBe(first.intent_id);

    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: '  Eagles  ' } });
    expect((await submit()).intent_id).toBe(first.intent_id); // the edit is undone
  });

  it('picks the coach by name from the staff of the acting school', async () => {
    openDialog();
    fill();
    const coach = screen.getByRole('combobox', { name: 'Coach' });
    fireEvent.focus(coach);
    fireEvent.change(coach, { target: { value: 'Zawadi' } });
    fireEvent.click(await screen.findByRole('option', { name: 'Zawadi Mwl · Coach' }));
    expect(
      state.request.mock.calls.map(([call]) => (call as { params: object }).params),
    ).toContainEqual({ kind: 'staff', limit: 100, q: 'Zawadi', cursor: undefined });
    expect((await submit()).coach_id).toBe('p-500');
  });

  it('shows the server refusal of a second team with the same name', async () => {
    state.create.mockRejectedValue(refused(409, 'A team with this name, sport and season already exists.'));
    openDialog();
    fill();
    await submit();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Eagles');
  });
});

describe('a person who holds only the team grant', () => {
  it('reaches New team on Learner records although every record list is refused, and creates a team', async () => {
    const answer = state.request.getMockImplementation()!;
    state.request.mockImplementation(async (call: { url: string }) => {
      if (call.url.startsWith('/learner-records')) throw refused(403, 'Not permitted');
      return answer(call);
    });
    state.create.mockResolvedValue({ data: { id: 'team-1' } });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <LearnerRecordsPage />
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'New team' }));
    fill();
    expect(await submit()).toMatchObject({ name: 'Eagles', sport: 'football' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(NAV_ALSO_ADMITS['/records/learners']).toContain('activities.sports_team.manage');
  });
});
