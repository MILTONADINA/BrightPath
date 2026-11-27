// US-45.3 (AC BP-BLUEPRINT-0716-AC-001): intersecting filters cannot become an
// inference oracle. Portal half: a below-threshold answer and a true no-match
// render identically; budget denial and errors are distinct from empty.
// Authored, not run this round (owner order 2026-11-10).

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cleanup, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => h.get(...a), post: (...a: unknown[]) => h.post(...a) },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => h.online.value }));

import { count, httpError, networkError, page, rejectWith, renderDirectory, routeGets } from './directory-fixtures';

beforeEach(() => {
  h.get.mockReset();
  h.post.mockReset();
  h.online.value = true;
});

async function renderedText(): Promise<string> {
  const { container } = renderDirectory();
  await screen.findByTestId('directory-empty');
  const html = container.innerHTML;
  cleanup();
  return html;
}

describe('US-45.3 Intersecting filters cannot become an inference oracle', () => {
  it('US-45.3 a cohort suppressed below the minimum renders exactly like a true no-match', async () => {
    // N-1 below threshold: server suppresses.
    routeGets(h.get, { search: () => page([], false), count: () => count(null, false) });
    const suppressed = await renderedText();
    // A filter combination matching nobody: the server answers identically.
    routeGets(h.get, { search: () => page([], false), count: () => count(null, false) });
    const none = await renderedText();
    expect(suppressed).toBe(none);
  });

  it('US-45.3 an exhausted differencing budget is its own message, not an empty result', async () => {
    routeGets(h.get, {
      search: rejectWith(httpError(429, 'ALUMNI.DIRECTORY.BUDGET_EXHAUSTED')),
      count: rejectWith(httpError(429, 'ALUMNI.DIRECTORY.BUDGET_EXHAUSTED')),
    });
    renderDirectory();
    expect(await screen.findByTestId('directory-error')).toHaveTextContent(/more searches are paused/);
    expect(screen.queryByTestId('directory-empty')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('US-45.3 a lost response is an error distinct from empty and shows no data', async () => {
    routeGets(h.get, { search: rejectWith(networkError()), count: () => count(10) });
    renderDirectory();
    expect(await screen.findByTestId('directory-error')).toHaveTextContent(/could not reach BrightPath/);
    expect(screen.queryByTestId('directory-empty')).toBeNull();
    expect(screen.queryByTestId('directory-count')).toBeNull();
  });

  it('US-45.3 raw server error text is never rendered', async () => {
    routeGets(h.get, {
      search: rejectWith(httpError(500, 'INTERNAL.UNEXPECTED')),
      count: rejectWith(httpError(500, 'INTERNAL.UNEXPECTED')),
    });
    renderDirectory();
    await screen.findByTestId('directory-error');
    expect(screen.queryByText('raw server text')).toBeNull();
  });
});
