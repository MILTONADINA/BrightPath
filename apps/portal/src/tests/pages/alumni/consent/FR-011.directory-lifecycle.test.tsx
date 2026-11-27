/**
 * FR-011 (BP-BLUEPRINT-0691-001) — a profile defaults to private; publication
 * needs an explicit grant; every transition is versioned and attributable; a
 * stale publication or removed grant never shows the profile as discoverable.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: mocks.get } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { tenant_id: 'tenant-1' } }) }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import { AlumniConsentRecordView } from '@/pages/alumni/consent/AlumniConsentRecordView';
import { normaliseGrantStates, normaliseHistory } from '@/lib/api/alumni-consent';
import { directoryHistoryLine, directoryStatusLabel } from '@/pages/alumni/consent/alumni-consent-view-model';
import { ALUMNI_ID, emptyHistory, privateGrantStates, renderWithQuery, routeGets } from './alumni-consent-test-utils';

beforeEach(() => { mocks.get.mockReset(); });

function withDirectory(directory: Record<string, unknown>) {
  return { ...privateGrantStates(), directory };
}

describe('FR-011 directory lifecycle on the staff record', () => {
  it('defaults to private when the server sends no directory state', () => {
    const states = normaliseGrantStates({ alumni_id: ALUMNI_ID, grants: [] }, ALUMNI_ID);
    expect(states.directory).toEqual({ state: 'PRIVATE', version: 0, discoverable: false });
    expect(states.grants.map((g) => g.state)).toEqual(['NONE', 'NONE', 'NONE', 'NONE', 'NONE']);
  });

  it('treats anything but a literal true as not discoverable', () => {
    const states = normaliseGrantStates(
      { grants: [], directory: { state: 'PUBLISHED', version: 4, discoverable: 'true' } },
      ALUMNI_ID,
    );
    expect(states.directory.discoverable).toBe(false);
    expect(normaliseGrantStates({ directory: { state: 'LIVE' } }, ALUMNI_ID).directory.state).toBe('PRIVATE');
  });

  it('shows a stale publication as not discoverable', async () => {
    mocks.get.mockImplementation(
      routeGets({ grantStates: { data: withDirectory({ state: 'PUBLISHED', version: 3, discoverable: false }) } }),
    );
    renderWithQuery(<AlumniConsentRecordView alumniId={ALUMNI_ID} />);
    const block = await screen.findByTestId('directory-status');
    expect(within(block).getByTestId('directory-state').textContent).toBe('Published');
    expect(within(block).getByText('Not discoverable: the directory grant is no longer in effect')).toBeTruthy();
    expect(within(block).queryByText('Discoverable in the directory')).toBeNull();
  });

  it('shows discoverable only for a published profile under an effective grant', async () => {
    mocks.get.mockImplementation(
      routeGets({ grantStates: { data: withDirectory({ state: 'PUBLISHED', version: 2, discoverable: true }) } }),
    );
    renderWithQuery(<AlumniConsentRecordView alumniId={ALUMNI_ID} />);
    const block = await screen.findByTestId('directory-status');
    expect(within(block).getByText('Discoverable in the directory')).toBeTruthy();
  });

  it('never calls an eligible, withdrawn or suspended profile discoverable', () => {
    for (const state of ['ELIGIBLE', 'SUSPENDED', 'WITHDRAWN', 'CORRECTED'] as const) {
      const label = directoryStatusLabel({ state, version: 1, discoverable: true });
      expect(label.discoverable).toBe(false);
      expect(label.discoverableText).toBe('Not discoverable in the directory');
    }
    expect(directoryStatusLabel({ state: 'ELIGIBLE', version: 1, discoverable: false }).text).toMatch(/still private/);
  });

  it('lists every transition newest first with version, actor and authority', async () => {
    const history = {
      ...emptyHistory(),
      directory: [
        { version: 1, state: 'ELIGIBLE', grant_version: null, actor_kind: 'STAFF', actor_id: 'staff-1', authority: 'STAFF_CAPABILITY', effective_at: '2026-01-10T09:00:00Z' },
        { version: 2, state: 'PUBLISHED', grant_version: 1, actor_kind: 'SUBJECT', actor_id: 'alum-1', authority: 'SUBJECT_GRANT', effective_at: '2026-02-10T09:00:00Z' },
        { version: 3, state: 'WITHDRAWN', grant_version: 1, actor_kind: 'SUBJECT', actor_id: 'alum-1', authority: 'SUBJECT_GRANT', effective_at: '2026-03-10T09:00:00Z' },
      ],
    };
    mocks.get.mockImplementation(
      routeGets({
        history: { data: history },
        grantStates: { data: withDirectory({ state: 'WITHDRAWN', version: 3, discoverable: false }) },
      }),
    );
    renderWithQuery(<AlumniConsentRecordView alumniId={ALUMNI_ID} />);
    const list = await screen.findByRole('list', { name: 'Directory history' });
    const lines = within(list).getAllByRole('listitem').map((li) => li.textContent);
    expect(lines).toEqual([
      'Version 3: Withdrawn by the alumnus on 10 Mar 2026, authority SUBJECT_GRANT',
      'Version 2: Published by the alumnus on 10 Feb 2026, authority SUBJECT_GRANT',
      'Version 1: Eligible (still private until the alumnus publishes) by school staff on 10 Jan 2026, authority STAFF_CAPABILITY',
    ]);
    // Opaque actor ids are never printed.
    expect(screen.queryByText(/staff-1|alum-1/)).toBeNull();
  });

  it('drops history entries with unknown states instead of guessing', () => {
    const history = normaliseHistory({ directory: [{ version: 1, state: 'LIVE' }, { version: 2, state: 'PRIVATE' }] }, ALUMNI_ID);
    expect(history.directory).toEqual([]);
    expect(
      directoryHistoryLine({ version: 5, state: 'SUSPENDED', grant_version: null, actor_kind: null, authority: null, effective_at: null }),
    ).toBe('Version 5: Suspended by an unrecorded actor on time not recorded');
  });

  it('renders no directory administration control (capability denied by default)', async () => {
    mocks.get.mockImplementation(routeGets({ grantStates: { data: withDirectory({ state: 'ELIGIBLE', version: 1, discoverable: false }) } }));
    renderWithQuery(<AlumniConsentRecordView alumniId={ALUMNI_ID} />);
    await screen.findByTestId('directory-status');
    expect(screen.queryAllByRole('button', { name: /eligible|suspend|correct|publish/i })).toHaveLength(0);
  });
});
