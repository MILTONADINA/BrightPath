// FR-002 (BP-BLUEPRINT-0714-001): directory access is an explicit capability;
// contact points are never searchable or shown. Authored, not run this round
// (owner order 2026-11-10).

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => h.get(...a), post: (...a: unknown[]) => h.post(...a) },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => h.online.value }));

import { directoryQuery, requestDirectoryExport, type AlumniDirectoryFilters } from '@/lib/api/alumni-directory';
import { classifyDirectoryError } from '@/pages/alumni/directory/directory-errors';
import { visibleFieldRows } from '@/pages/alumni/directory/directory-ui.helpers';
import { PROFILE_A, count, entry, httpError, page, rejectWith, renderDirectory, routeGets } from './directory-fixtures';

beforeEach(() => {
  h.get.mockReset();
  h.post.mockReset();
  h.online.value = true;
});

describe('FR-002 capability-gated, contact-free directory', () => {
  it('FR-002 shows the denied state with no data when the capability is not granted', async () => {
    routeGets(h.get, {
      search: rejectWith(httpError(403, 'ALUMNI.CAPABILITY.NOT_GRANTED')),
      count: rejectWith(httpError(403, 'ALUMNI.CAPABILITY.NOT_GRANTED')),
    });
    renderDirectory();
    expect(await screen.findByTestId('directory-denied')).toHaveTextContent(
      'The alumni directory is not available to you.',
    );
    expect(screen.queryByTestId('directory-card')).toBeNull();
    expect(screen.queryByTestId('directory-count')).toBeNull();
    expect(screen.queryByText('raw server text')).toBeNull();
  });

  it('FR-002 treats the release disabled-operation code as denied, whatever the status', async () => {
    routeGets(h.get, {
      search: rejectWith(httpError(404, 'RELEASE.OPERATION.DISABLED')),
      count: () => count(20),
    });
    renderDirectory();
    expect(await screen.findByTestId('directory-denied')).toBeInTheDocument();
    expect(classifyDirectoryError(httpError(503, 'RELEASE_AUTHORITY_UNAVAILABLE')).kind).toBe('denied');
    // Discrimination is by code: a bare 403 without a registered code is not "denied".
    expect(classifyDirectoryError({ response: { status: 403, data: {} } }).kind).toBe('unknown');
  });

  it('FR-002 has no email, phone or free-text search input', async () => {
    routeGets(h.get, { search: () => page([entry(PROFILE_A, { NAME: 'A' })]), count: () => count(10) });
    renderDirectory();
    await screen.findAllByTestId('directory-card');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('searchbox')).toBeNull();
    expect(screen.queryByLabelText(/email|phone/i)).toBeNull();
  });

  it('FR-002 never serialises a contact-point filter even if one is forced in', () => {
    const forced = { current_email: ['a@b.test'], phone: ['+254'] } as unknown as AlumniDirectoryFilters;
    const q = directoryQuery({ filters: forced });
    expect([...q.keys()]).toEqual(['purpose']);
  });

  it('FR-002 never renders a contact-like field a server might send', () => {
    const rows = visibleFieldRows(entry(PROFILE_A, { NAME: 'A', current_email: 'a@b.test', PROGRAMME: 'Law' }));
    expect(rows.map((r) => r.key)).toEqual(['PROGRAMME']);
  });

  it('FR-002 export sends one intent as Idempotency-Key and intent_id and surfaces the disabled code', async () => {
    h.post.mockRejectedValue(httpError(404, 'RELEASE.OPERATION.DISABLED'));
    const intent = '33333333-3333-4333-8333-333333333333';
    const err = await requestDirectoryExport(intent).catch((e: unknown) => e);
    expect(h.post).toHaveBeenCalledWith(
      '/alumni/directory/exports',
      { intent_id: intent, purpose: 'DIRECTORY' },
      { headers: { 'Idempotency-Key': intent } },
    );
    expect(classifyDirectoryError(err).kind).toBe('denied');
  });
});
