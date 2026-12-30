// US-45.1 (AC BP-BLUEPRINT-0714-AC-001): search never matches or counts fields
// without a grant. Portal half of the Gherkin scenario. Authored, not run this
// round (owner order 2026-11-10).

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => h.get(...a), post: (...a: unknown[]) => h.post(...a) },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => h.online.value }));

import { PROFILE_A, count, entry, page, renderDirectory, routeGets, sentQuery } from './directory-fixtures';

beforeEach(() => {
  h.get.mockReset();
  h.post.mockReset();
  h.online.value = true;
});

describe('US-45.1 Search only over fields published to my audience and purpose', () => {
  it('US-45.1 Given A published year and programme only, the card shows exactly those published fields', async () => {
    routeGets(h.get, {
      search: () => page([entry(PROFILE_A, { NAME: 'Amina Okafor', GRADUATION_YEAR: '2015', PROGRAMME: 'Law' })]),
      count: () => count(11),
    });
    renderDirectory();
    const [card] = await screen.findAllByTestId('directory-card');
    const labels = within(card)
      .getAllByRole('term')
      .map((el) => el.textContent);
    expect(labels).toEqual(['Graduation year', 'Programme']);
    expect(within(card).queryByText(/Employer|Country/)).toBeNull();
  });

  it('US-45.1 the client never sends a filter for a field it holds no server grant signal for', async () => {
    routeGets(h.get, { search: () => page([], false), count: () => count(null) });
    renderDirectory();
    await screen.findByTestId('directory-empty');
    expect(h.get.mock.calls.length).toBeGreaterThan(0);
    for (const call of h.get.mock.calls) {
      const q = new URLSearchParams(sentQuery(call));
      for (const key of ['employer', 'locationCountry', 'industry', 'programme', 'graduationYear']) {
        expect(q.has(key)).toBe(false);
      }
    }
  });

  it('US-45.1 the location/employer search answer reveals nothing: no rows, no number', async () => {
    routeGets(h.get, { search: () => page([], false), count: () => count(null) });
    renderDirectory();
    expect(await screen.findByTestId('directory-empty')).toBeInTheDocument();
    expect(screen.queryByTestId('directory-card')).toBeNull();
    expect(screen.getByTestId('directory-count')).toHaveTextContent('Results are limited by privacy settings');
  });

  it('US-45.1 a plain-language privacy note explains what is shown', async () => {
    routeGets(h.get, { search: () => page([], false), count: () => count(null) });
    renderDirectory();
    expect(await screen.findByTestId('directory-privacy-note')).toHaveTextContent(/chose to share/);
  });
});
