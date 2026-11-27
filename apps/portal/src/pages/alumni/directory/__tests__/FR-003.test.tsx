// FR-003 (BP-BLUEPRINT-0715-001): private by default; a withdrawal applies at
// every boundary; nothing is cached on the device. Authored, not run this
// round (owner order 2026-11-10).

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => h.get(...a), post: (...a: unknown[]) => h.post(...a) },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => h.online.value }));

import { AlumniDirectorySearch } from '@/pages/alumni/directory/AlumniDirectorySearch';
import { DIRECTORY_STALE_AFTER_MS } from '@/pages/alumni/directory/useDirectorySearch';
import {
  PROFILE_A,
  count,
  entry,
  httpError,
  page,
  rejectWith,
  renderDirectory,
  routeGets,
} from './directory-fixtures';

beforeEach(() => {
  h.get.mockReset();
  h.post.mockReset();
  h.online.value = true;
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('FR-003 withdrawal at every boundary', () => {
  it('FR-003 every profile open is a fresh lookup, so a withdrawal applies on the next open', async () => {
    const user = userEvent.setup();
    let withdrawn = false;
    routeGets(h.get, {
      search: () => page([entry(PROFILE_A, { NAME: 'Amina Okafor', EMPLOYER: 'Acme' })]),
      count: () => count(10),
      lookup: () => {
        if (withdrawn) throw httpError(404, 'ALUMNI.DIRECTORY.NOT_FOUND');
        return { data: entry(PROFILE_A, { NAME: 'Amina Okafor', EMPLOYER: 'Acme' }) };
      },
    });
    renderDirectory();
    await user.click(await screen.findByRole('button', { name: /View details/ }));
    expect(await within(screen.getByRole('dialog')).findByText('Acme')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    withdrawn = true;
    await user.click(screen.getByRole('button', { name: /View details/ }));
    expect(await screen.findByTestId('directory-profile-unavailable')).toHaveTextContent(
      'This profile is not available to you.',
    );
    expect(within(screen.getByRole('dialog')).queryByText('Acme')).toBeNull();
    const lookups = h.get.mock.calls.filter((c) => String(c[0]).startsWith(`/alumni/directory/${PROFILE_A}`));
    expect(lookups).toHaveLength(2);
  });

  it('FR-003 going offline drops every row and keeps nothing on the device', async () => {
    routeGets(h.get, { search: () => page([entry(PROFILE_A, { NAME: 'Amina Okafor' })]), count: () => count(10) });
    const view = renderDirectory();
    await screen.findAllByTestId('directory-card');
    // Re-render the same tree with the offline status.
    h.online.value = false;
    view.rerender(<AlumniDirectorySearch />);
    expect(await screen.findByTestId('directory-offline')).toBeInTheDocument();
    expect(screen.queryByText('Amina Okafor')).toBeNull();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('FR-003 a result older than the stale bound is hidden until refreshed', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    routeGets(h.get, { search: () => page([entry(PROFILE_A, { NAME: 'Amina Okafor' })]), count: () => count(10) });
    renderDirectory();
    await screen.findAllByTestId('directory-card');
    await act(async () => {
      vi.advanceTimersByTime(DIRECTORY_STALE_AFTER_MS + 1);
    });
    expect(await screen.findByTestId('directory-stale')).toBeInTheDocument();
    expect(screen.queryByText('Amina Okafor')).toBeNull();
  });

  it('FR-003 a refresh after withdrawal no longer shows the withdrawn person', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup();
    let withdrawn = false;
    routeGets(h.get, {
      search: () => (withdrawn ? page([], false) : page([entry(PROFILE_A, { NAME: 'Amina Okafor' })])),
      count: () => (withdrawn ? count(null) : count(10)),
      lookup: rejectWith(httpError(404, 'ALUMNI.DIRECTORY.NOT_FOUND')),
    });
    renderDirectory();
    await screen.findAllByTestId('directory-card');
    withdrawn = true;
    await act(async () => {
      vi.advanceTimersByTime(DIRECTORY_STALE_AFTER_MS + 1);
    });
    vi.useRealTimers();
    await user.click(await screen.findByRole('button', { name: 'Refresh' }));
    expect(await screen.findByTestId('directory-empty')).toBeInTheDocument();
    expect(screen.queryByText('Amina Okafor')).toBeNull();
  });
});
