/**
 * US-50.2 — Private by default, published by explicit versioned grant.
 * Staff alumni record consent view (portal, read-only).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within, fireEvent, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ get: vi.fn(), online: { value: true } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: mocks.get } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { tenant_id: 'tenant-1' } }) }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => mocks.online.value }));
// The grant-bound directory search is a separate screen (feature 45) with its
// own read path and tests; this suite focuses the record list and record view.
vi.mock('@/pages/alumni/directory/AlumniDirectorySearch', () => ({
  AlumniDirectorySearch: () => <div data-testid="grant-bound-directory" />,
}));

import { AlumniConsentRecordView } from '@/pages/alumni/consent/AlumniConsentRecordView';
import { AlumniDirectory } from '@/pages/alumni/AlumniTabContent';
import {
  ALUMNI_ID,
  denied,
  privateGrantStates,
  renderWithQuery,
  routeGets,
  serverError,
} from './alumni-consent-test-utils';

beforeEach(() => {
  mocks.get.mockReset();
  mocks.online.value = true;
});

describe('US-50.2 staff alumni record consent view', () => {
  it('shows a new profile as private with every purpose "Not granted"', async () => {
    mocks.get.mockImplementation(routeGets({}));
    renderWithQuery(<AlumniConsentRecordView alumniId={ALUMNI_ID} />);
    for (const purpose of ['DIRECTORY', 'MENTORSHIP', 'RECRUITMENT', 'RESEARCH', 'FUNDRAISING']) {
      const row = await screen.findByTestId(`grant-${purpose}`);
      expect(within(row).getByText('Not granted')).toBeTruthy();
    }
    expect(screen.getByText('Private')).toBeTruthy();
    expect(screen.getByText('Not discoverable in the directory')).toBeTruthy();
  });

  it('labels granted, withdrawn and expired purposes in text, not colour alone', async () => {
    const states = privateGrantStates();
    states.grants[1] = { purpose: 'MENTORSHIP', state: 'GRANTED', version: 2, audience: 'STAFF', window_end: '2027-03-01T12:00:00.000Z' } as never;
    states.grants[2] = { purpose: 'RECRUITMENT', state: 'WITHDRAWN', version: 3, audience: null, window_end: null } as never;
    states.grants[3] = { purpose: 'RESEARCH', state: 'EXPIRED', version: 1, audience: null, window_end: null } as never;
    mocks.get.mockImplementation(routeGets({ grantStates: { data: states } }));
    renderWithQuery(<AlumniConsentRecordView alumniId={ALUMNI_ID} />);
    expect(within(await screen.findByTestId('grant-MENTORSHIP')).getByText('Granted until 1 Mar 2027')).toBeTruthy();
    expect(within(screen.getByTestId('grant-MENTORSHIP')).getByText('(School staff)')).toBeTruthy();
    expect(within(screen.getByTestId('grant-RECRUITMENT')).getByText('Withdrawn')).toBeTruthy();
    expect(within(screen.getByTestId('grant-RESEARCH')).getByText('Expired')).toBeTruthy();
    expect(within(screen.getByTestId('grant-FUNDRAISING')).getByText('Not granted')).toBeTruthy();
  });

  it('reads an unknown grant state as "Not granted" (deny by default)', async () => {
    const states = privateGrantStates();
    states.grants[4] = { purpose: 'FUNDRAISING', state: 'DONATED', version: 9, audience: 'STAFF', window_end: '2030-01-01T00:00:00Z' } as never;
    mocks.get.mockImplementation(routeGets({ grantStates: { data: states } }));
    renderWithQuery(<AlumniConsentRecordView alumniId={ALUMNI_ID} />);
    expect(within(await screen.findByTestId('grant-FUNDRAISING')).getByText('Not granted')).toBeTruthy();
  });

  it('shows award labels only from the academic authority projection', async () => {
    mocks.get.mockImplementation(
      routeGets({
        awards: {
          data: [
            { id: 'l1', award_ref: 'award-1', award_version: 1, projection: { award_ref: 'award-1', label: 'BSc Physics', issued_period: '2019' } },
            { id: 'l2', award_ref: 'award-2', award_version: 1, projection: null, degree_obtained: 'PhD (copied)' },
          ],
        },
      }),
    );
    renderWithQuery(<AlumniConsentRecordView alumniId={ALUMNI_ID} />);
    expect(await screen.findByText('BSc Physics')).toBeTruthy();
    expect(screen.getByText('Award label unavailable from the academic record')).toBeTruthy();
    expect(screen.queryByText(/PhD \(copied\)/)).toBeNull();
  });

  it('shows "You do not have access to this field" for every denied panel', async () => {
    mocks.get.mockImplementation(
      routeGets({ record: denied(), grantStates: denied(), history: denied(), awards: denied(404) }),
    );
    renderWithQuery(<AlumniConsentRecordView alumniId={ALUMNI_ID} />);
    await waitFor(() => expect(screen.getAllByText('You do not have access to this field')).toHaveLength(6));
    expect(screen.queryByText('Not granted')).toBeNull();
    expect(screen.queryByText('Amina Okafor')).toBeNull();
  });

  it('shows a distinct, retryable error state', async () => {
    mocks.get.mockImplementation(routeGets({ grantStates: serverError() }));
    renderWithQuery(<AlumniConsentRecordView alumniId={ALUMNI_ID} />);
    const errors = await screen.findAllByText('This part of the record could not be loaded.', {}, { timeout: 4000 });
    expect(errors.length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: 'Retry' }).length).toBeGreaterThan(0);
  });

  it('is online-only: offline makes no request and saves nothing', () => {
    mocks.online.value = false;
    mocks.get.mockImplementation(routeGets({}));
    renderWithQuery(<AlumniConsentRecordView alumniId={ALUMNI_ID} />);
    expect(screen.getByText(/You are offline\..*nothing is saved on this device\./)).toBeTruthy();
    expect(mocks.get).not.toHaveBeenCalled();
  });

  it('offers staff no control to grant, withdraw or publish', async () => {
    mocks.get.mockImplementation(routeGets({}));
    renderWithQuery(<AlumniConsentRecordView alumniId={ALUMNI_ID} />);
    await screen.findByTestId('grant-DIRECTORY');
    expect(screen.queryAllByRole('switch')).toHaveLength(0);
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.queryAllByRole('button', { name: /grant|withdraw|publish|suspend|eligible|correct/i })).toHaveLength(0);
  });

  it('directory shows "No alumni yet" when empty and opens the record from a card', async () => {
    mocks.get.mockImplementation(routeGets({}));
    const { unmount } = renderWithQuery(<AlumniDirectory alumni={[]} />);
    expect(screen.getByText('No alumni yet')).toBeTruthy();
    unmount();
    renderWithQuery(<AlumniDirectory alumni={[{ id: ALUMNI_ID, full_name: 'Amina Okafor' }]} />);
    expect(mocks.get).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Consent and visibility for Amina Okafor' }));
    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(await screen.findByTestId('grant-DIRECTORY')).toBeTruthy();
  });
});
