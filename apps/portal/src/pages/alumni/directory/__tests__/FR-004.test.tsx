// FR-004 (BP-BLUEPRINT-0716-001): one disclosure decision for rows, counts,
// pagination and errors. The screen never shows a count that differs from the
// server's disclosure-policy count. Authored, not run this round (owner order
// 2026-11-10).

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => h.get(...a), post: (...a: unknown[]) => h.post(...a) },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => h.online.value }));

import { parseDirectoryPage } from '@/lib/api/alumni-directory';
import { combineDirectoryAnswers } from '@/pages/alumni/directory/useDirectorySearch';
import { PROFILE_A, PROFILE_B, count, entry, page, renderDirectory, routeGets } from './directory-fixtures';

beforeEach(() => {
  h.get.mockReset();
  h.post.mockReset();
  h.online.value = true;
});

describe('FR-004 one disclosure policy for every channel', () => {
  it('FR-004 a suppressed result shows the privacy line and no number', async () => {
    routeGets(h.get, { search: () => page([], false), count: () => count(null, false) });
    renderDirectory();
    expect(await screen.findByTestId('directory-count')).toHaveTextContent(
      'Results are limited by privacy settings',
    );
    expect(screen.getByText('No alumni match the filters you are allowed to use')).toBeInTheDocument();
    expect(screen.queryByText(/\d+ alumn/)).toBeNull();
  });

  it('FR-004 rows and count that disagree are indeterminate and nothing is shown', async () => {
    routeGets(h.get, {
      search: () => page([entry(PROFILE_A, { NAME: 'Amina Okafor' })], true),
      count: () => count(null, false),
    });
    renderDirectory();
    expect(await screen.findByTestId('directory-indeterminate')).toBeInTheDocument();
    expect(screen.queryByText('Amina Okafor')).toBeNull();
    expect(screen.queryByTestId('directory-count')).toBeNull();
  });

  it('FR-004 a count smaller than the rows returned is indeterminate', () => {
    const view = combineDirectoryAnswers(
      { data: [entry(PROFILE_A, {}), entry(PROFILE_B, {})], disclosed: true, nextCursor: null },
      { disclosed: true, count: 1 },
    );
    expect(view).toBeNull();
  });

  it('FR-004 a suppressed page never surfaces rows even if the body carried some', () => {
    const parsed = parseDirectoryPage({ data: [entry(PROFILE_A, { NAME: 'x' })], disclosed: false, nextCursor: 'abc' });
    expect(parsed).toEqual({ data: [], disclosed: false, nextCursor: null });
  });

  it('FR-004 a malformed body is indeterminate, not empty', async () => {
    routeGets(h.get, { search: () => ({ data: { data: [] } }), count: () => count(10) });
    renderDirectory();
    expect(await screen.findByTestId('directory-indeterminate')).toBeInTheDocument();
    expect(screen.queryByTestId('directory-empty')).toBeNull();
  });

  it('FR-004 a continuation page that is now suppressed hides everything', async () => {
    const user = userEvent.setup();
    let call = 0;
    routeGets(h.get, {
      search: () => {
        call += 1;
        return call === 1 ? page([entry(PROFILE_A, { NAME: 'Amina Okafor' })], true, 'cursor-1') : page([], false);
      },
      count: () => count(30),
    });
    renderDirectory();
    await user.click(await screen.findByRole('button', { name: 'Show more results' }));
    expect(await screen.findByTestId('directory-empty')).toBeInTheDocument();
    expect(screen.queryByText('Amina Okafor')).toBeNull();
    const more = h.get.mock.calls.filter((c) => c[0] === '/alumni/directory')[1];
    expect((more[1] as { params: URLSearchParams }).params.get('after')).toBe('cursor-1');
  });
});
