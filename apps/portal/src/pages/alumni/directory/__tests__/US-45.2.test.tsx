// US-45.2 (AC BP-BLUEPRINT-0715-AC-001): withdrawal applies everywhere at
// once. Portal half: lookup, search and count are re-read from the server on
// every boundary; nothing survives in device storage. Authored, not run this
// round (owner order 2026-11-10).

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => h.get(...a), post: (...a: unknown[]) => h.post(...a) },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => h.online.value }));

import { PROFILE_A, count, entry, httpError, page, renderDirectory, routeGets } from './directory-fixtures';

beforeEach(() => {
  h.get.mockReset();
  h.post.mockReset();
  h.online.value = true;
  localStorage.clear();
  sessionStorage.clear();
});

describe('US-45.2 Withdrawal applies everywhere at once', () => {
  it('US-45.2 a field withdrawn between search and lookup is absent from the lookup view', async () => {
    const user = userEvent.setup();
    routeGets(h.get, {
      search: () => page([entry(PROFILE_A, { NAME: 'Amina Okafor', EMPLOYER: 'Acme' })]),
      count: () => count(10),
      lookup: () => ({ data: entry(PROFILE_A, { NAME: 'Amina Okafor' }) }),
    });
    renderDirectory();
    await user.click(await screen.findByRole('button', { name: /View details/ }));
    const dialog = screen.getByRole('dialog');
    await within(dialog).findByTestId('directory-profile-fields');
    expect(within(dialog).queryByText('Acme')).toBeNull();
  });

  it('US-45.2 a lookup after the audience changes answers one non-disclosing message', async () => {
    const user = userEvent.setup();
    routeGets(h.get, {
      search: () => page([entry(PROFILE_A, { NAME: 'Amina Okafor' })]),
      count: () => count(10),
      lookup: () => {
        throw httpError(404, 'ALUMNI.DIRECTORY.NOT_FOUND');
      },
    });
    renderDirectory();
    await user.click(await screen.findByRole('button', { name: /View details/ }));
    expect(await screen.findByTestId('directory-profile-unavailable')).toHaveTextContent(
      'This profile is not available to you.',
    );
  });

  it('US-45.2 a capability removed mid-session denies the whole directory', async () => {
    const user = userEvent.setup();
    routeGets(h.get, {
      search: () => page([entry(PROFILE_A, { NAME: 'Amina Okafor' })]),
      count: () => count(10),
      lookup: () => {
        throw httpError(403, 'ALUMNI.CAPABILITY.NOT_GRANTED');
      },
    });
    renderDirectory();
    await user.click(await screen.findByRole('button', { name: /View details/ }));
    expect(await screen.findByTestId('directory-denied')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText('Amina Okafor')).toBeNull();
  });

  it('US-45.2 focus returns to the opening control after the dialog closes', async () => {
    const user = userEvent.setup();
    routeGets(h.get, {
      search: () => page([entry(PROFILE_A, { NAME: 'Amina Okafor' })]),
      count: () => count(10),
      lookup: () => ({ data: entry(PROFILE_A, { NAME: 'Amina Okafor' }) }),
    });
    renderDirectory();
    const opener = await screen.findByRole('button', { name: /View details/ });
    await user.click(opener);
    await user.click(await screen.findByRole('button', { name: 'Close' }));
    await vi.waitFor(() => expect(document.activeElement).toBe(opener));
  });

  it('US-45.2 no directory data is written to device storage', async () => {
    routeGets(h.get, { search: () => page([entry(PROFILE_A, { NAME: 'Amina Okafor' })]), count: () => count(10) });
    renderDirectory();
    await screen.findAllByTestId('directory-card');
    const stored = JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage });
    expect(stored).not.toContain('Amina');
    expect(stored).not.toContain(PROFILE_A);
  });
});
