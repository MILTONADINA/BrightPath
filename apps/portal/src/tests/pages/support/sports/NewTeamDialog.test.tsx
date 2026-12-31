/**
 * J095 "New team" (feature-03 FR-024/FR-025, AC-D.4): the form keeps one
 * intent id per content — a retry after a lost response or a second-factor
 * step, trimmed whitespace and an undone edit still answer with the first
 * team, and different content gets a new id. The coach is picked by name
 * from the staff of the acting school; no reference is a typed identifier.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ request: vi.fn(), mutate: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { request: state.request } }));
vi.mock('@/hooks/useSports', () => ({
  useCreateSportsTeam: () => ({ mutate: state.mutate, isPending: false }),
}));

import { NewTeamDialog } from '@/pages/support/sports/NewTeamDialog';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function openDialog() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <NewTeamDialog open onClose={vi.fn()} />
    </QueryClientProvider>,
  );
}

function fill(name = 'Eagles', sport = 'football') {
  fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: name } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Sport' }), { target: { value: sport } });
}

const submit = () => fireEvent.click(screen.getByRole('button', { name: 'New team' }));
const lastInput = () => {
  const calls = state.mutate.mock.calls;
  return calls[calls.length - 1][0] as Record<string, unknown>;
};

beforeEach(() => {
  state.request.mockReset();
  state.mutate.mockReset();
  // The server answers the search: a name only appears after it is searched,
  // exactly like the record screens (FR-022).
  state.request.mockImplementation(
    async ({ params }: { params: Record<string, string | undefined> }) => {
      if (params.q) {
        return { data: { data: [{ id: 'p-500', display_name: 'Zawadi Mwl', position: 'Coach' }], meta: { nextCursor: null } } };
      }
      return { data: { data: [], meta: { nextCursor: null } } };
    },
  );
});

describe('the New team form', () => {
  it('sends trimmed content and keeps one intent id per content, including an undone edit', () => {
    openDialog();
    fill('  Eagles  ', ' football ');
    submit();
    expect(lastInput()).toMatchObject({
      name: 'Eagles',
      sport: 'football',
      season: undefined,
      coach_id: undefined,
    });
    const first = lastInput().intent_id as string;
    expect(first).toMatch(UUID);

    submit(); // a retry after a lost response: the first team answers
    expect(lastInput().intent_id).toBe(first);

    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Eagles II' } });
    submit();
    const second = lastInput().intent_id as string;
    expect(second).not.toBe(first);

    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: '  Eagles  ' } });
    submit(); // the edit is undone: the first content keeps its id
    expect(lastInput().intent_id).toBe(first);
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
    submit();
    expect(lastInput().coach_id).toBe('p-500');
  });
});