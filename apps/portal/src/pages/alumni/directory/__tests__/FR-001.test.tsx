// FR-001 (BP-BLUEPRINT-0714-001): search, filters and lookups run only over
// fields published to the caller's purpose and audience, and return only those
// fields. Authored, not run this round (owner order 2026-11-10).

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => h.get(...a), post: (...a: unknown[]) => h.post(...a) },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => h.online.value }));

import { directoryQuery } from '@/lib/api/alumni-directory';
import { pruneFilters } from '@/pages/alumni/directory/directory-ui.helpers';
import { PROFILE_A, PROFILE_B, count, entry, page, renderDirectory, routeGets, sentQuery } from './directory-fixtures';

beforeEach(() => {
  h.get.mockReset();
  h.post.mockReset();
  h.online.value = true;
});

describe('FR-001 grant-bound directory search', () => {
  it('FR-001 renders only the fields the server returned for each person', async () => {
    routeGets(h.get, {
      search: () =>
        page([
          entry(PROFILE_A, { NAME: 'Amina Okafor', GRADUATION_YEAR: '2015' }),
          entry(PROFILE_B, { NAME: 'Kwame Mensah', PROGRAMME: 'Engineering' }),
        ]),
      count: () => count(12),
    });
    renderDirectory();
    const cards = await screen.findAllByTestId('directory-card');
    expect(cards).toHaveLength(2);
    expect(within(cards[0]).getByText('Graduation year')).toBeInTheDocument();
    expect(within(cards[0]).queryByText('Programme')).toBeNull();
    expect(within(cards[1]).getByText('Engineering')).toBeInTheDocument();
    expect(within(cards[1]).queryByText('Graduation year')).toBeNull();
    expect(screen.queryByText('Employer')).toBeNull();
  });

  it('FR-001 shows the server disclosure count, never a count derived from rows', async () => {
    routeGets(h.get, {
      search: () => page([entry(PROFILE_A, { NAME: 'Amina Okafor' })]),
      count: () => count(40),
    });
    renderDirectory();
    expect(await screen.findByTestId('directory-count')).toHaveTextContent('40 alumni match');
  });

  it('FR-001 renders no filter input when the server declares no allowed filters', async () => {
    routeGets(h.get, { search: () => page([entry(PROFILE_A, { NAME: 'A' })]), count: () => count(10) });
    renderDirectory();
    await screen.findAllByTestId('directory-card');
    expect(screen.getByTestId('directory-filters-denied')).toBeInTheDocument();
    expect(screen.queryByTestId('directory-filters')).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('FR-001 sends the DIRECTORY purpose and a bounded default page of 25', async () => {
    routeGets(h.get, { search: () => page([], false), count: () => count(null) });
    renderDirectory();
    await screen.findByTestId('directory-empty');
    const searchCall = h.get.mock.calls.find((c) => c[0] === '/alumni/directory');
    expect(searchCall).toBeDefined();
    const q = new URLSearchParams(sentQuery(searchCall as unknown[]));
    expect(q.get('purpose')).toBe('DIRECTORY');
    expect(q.get('limit')).toBe('25');
  });

  it('FR-001 drops every filter the caller is not allowed to use before sending', () => {
    const pruned = pruneFilters({ EMPLOYER: ['Acme'], PROGRAMME: ['Law'] }, ['PROGRAMME']);
    expect(pruned).toEqual({ PROGRAMME: ['Law'] });
    expect(pruneFilters({ EMPLOYER: ['Acme'] }, [])).toEqual({});
  });

  it('FR-001 serialises only the closed filter vocabulary with repeated keys', () => {
    const q = directoryQuery({ filters: { PROGRAMME: ['Law, Arts', 'Medicine'], GRADUATION_YEAR: ['2015'] } });
    expect(q.getAll('programme')).toEqual(['Law, Arts', 'Medicine']);
    expect(q.getAll('graduationYear')).toEqual(['2015']);
    expect([...q.keys()].every((k) => ['purpose', 'programme', 'graduationYear'].includes(k))).toBe(true);
  });
});
