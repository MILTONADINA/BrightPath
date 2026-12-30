/**
 * Feature 03 FR-022 (LR-AC-9) and feature 62 SR-013 (SR-AC13): the picker
 * searches on the server, offers the next page, and has the server name a value
 * the pages do not hold.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { request: state.request } }));

import { SearchChoiceField } from '@/pages/record-screens/SearchChoiceField';

const person = (id: string, display_name: string) => ({ id, display_name, position: null });

function serve() {
  state.request.mockImplementation(async ({ params }: { params: Record<string, string | undefined> }) => {
    if (params.ids) return { data: { data: [person('p-900', 'Held Elsewhere')], meta: { nextCursor: null } } };
    if (params.q) return { data: { data: [person('p-500', 'Zawadi Learner')], meta: { nextCursor: null } } };
    if (params.cursor) return { data: { data: [person('p-101', 'Second Page')], meta: { nextCursor: null } } };
    return { data: { data: [person('p-1', 'First Page')], meta: { nextCursor: 'p-1' } } };
  });
}

function picker(value: string, onChange = vi.fn()) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SearchChoiceField label="Learner" kind="learner" value={value} onChange={onChange} />
    </QueryClientProvider>,
  );
  return onChange;
}

const asked = () => state.request.mock.calls.map(([call]) => (call as { params: object }).params);

beforeEach(() => {
  state.request.mockReset();
  serve();
});

describe('the record picker', () => {
  it('LR-AC-9 SR-AC13 searches names on the server and hands back the picked id', async () => {
    const onChange = picker('');
    const input = screen.getByRole('combobox', { name: 'Learner' });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'Zawadi' } });
    fireEvent.click(await screen.findByRole('option', { name: 'Zawadi Learner' }));
    expect(asked()).toContainEqual({ kind: 'learner', limit: 100, q: 'Zawadi', cursor: undefined });
    expect(onChange).toHaveBeenCalledWith('p-500');
  });

  it('LR-AC-9 SR-AC13 reads the next page from the server cursor', async () => {
    picker('');
    fireEvent.click(await screen.findByRole('button', { name: 'Show more: learner' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Learner' }));
    expect(await screen.findByRole('option', { name: 'Second Page' })).toBeInTheDocument();
    expect(asked()).toContainEqual({ kind: 'learner', limit: 100, q: undefined, cursor: 'p-1' });
  });

  it('LR-AC-9 SR-AC13 has the server name a value no page holds', async () => {
    picker('p-900');
    expect(await screen.findByDisplayValue('Held Elsewhere')).toBeInTheDocument();
    expect(asked()).toContainEqual({ kind: 'learner', limit: 100, ids: 'p-900' });
  });
});
