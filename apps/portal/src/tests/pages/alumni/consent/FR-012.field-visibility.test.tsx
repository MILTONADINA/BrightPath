/**
 * FR-012 (BP-BLUEPRINT-0692-001) — each discoverable field has its own
 * audience, purpose and window; granting industry alone leaves employer,
 * precise location, contact and biography denied.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, within } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: mocks.get } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { tenant_id: 'tenant-1' } }) }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import { AlumniConsentRecordView } from '@/pages/alumni/consent/AlumniConsentRecordView';
import { normaliseHistory, normaliseStaffRecord } from '@/lib/api/alumni-consent';
import { buildFieldRows } from '@/pages/alumni/consent/alumni-consent-view-model';
import { ALUMNI_ID, denied, emptyHistory, renderWithQuery, routeGets, staffRecord } from './alumni-consent-test-utils';

// The fixture's expected date is UTC; do not inherit the runner's time zone.
const originalTimezone = process.env.TZ;
// The view reads the real clock to decide whether a grant window is still open:
// pin only Date so the 2027-06-30 window_end is always in the future.
const NOW = new Date('2026-11-12T00:00:00Z');
beforeEach(() => {
  process.env.TZ = 'UTC';
  mocks.get.mockReset();
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
});
afterEach(() => {
  vi.useRealTimers();
  if (originalTimezone === undefined) delete process.env.TZ;
  else process.env.TZ = originalTimezone;
});

const industryGrant = {
  field: 'INDUSTRY',
  purpose: 'DIRECTORY',
  audience: 'STAFF',
  version: 1,
  revoked_at: null,
  window_end: '2027-06-30T00:00:00.000Z',
  actor_id: 'alum-1',
};

describe('FR-012 field visibility on the staff record', () => {
  it('industry visibility alone leaves every other field not visible and not granted', async () => {
    mocks.get.mockImplementation(
      routeGets({
        record: {
          data: staffRecord({
            alumni_employment: [{ industry: 'Energy', is_current: true }],
            disclosure: { audience: 'STAFF', purpose: 'DIRECTORY', granted_fields: ['INDUSTRY'] },
          }),
        },
        history: { data: { ...emptyHistory(), visibility: [industryGrant] } },
      }),
    );
    renderWithQuery(<AlumniConsentRecordView alumniId={ALUMNI_ID} />);
    const industry = await screen.findByTestId('field-INDUSTRY');
    expect(within(industry).getByText('Visible')).toBeTruthy();
    expect(await within(industry).findByText('School staff · Directory: Granted until 30 Jun 2027')).toBeTruthy();
    for (const field of ['EMPLOYER', 'OCCUPATION', 'CITY', 'COUNTRY', 'CONTACT', 'BIOGRAPHY', 'EXTERNAL_LINK', 'ACHIEVEMENTS']) {
      const row = screen.getByTestId(`field-${field}`);
      expect(within(row).getByText('Not visible')).toBeTruthy();
      expect(within(row).getByText('Not granted')).toBeTruthy();
    }
    expect(screen.getAllByText('Not shared with staff').length).toBe(3);
  });

  it('never marks contact as visible, even if a server listed it', () => {
    const record = normaliseStaffRecord(
      { id: ALUMNI_ID, disclosure: { granted_fields: ['CONTACT', 'INDUSTRY', 'SALARY'] }, current_email: 'a@example.org' },
      ALUMNI_ID,
    );
    expect(record.staff_visible_fields).toEqual(['INDUSTRY']);
    expect(JSON.stringify(record)).not.toContain('a@example.org');
    const rows = buildFieldRows([], new Set(['CONTACT', 'INDUSTRY'] as const), new Date('2026-11-12T00:00:00Z'));
    expect(rows.find((r) => r.field === 'CONTACT')?.visibleToStaff).toBe(false);
  });

  it('uses the latest version per field, audience and purpose', () => {
    const now = new Date('2026-11-12T00:00:00Z');
    const rows = buildFieldRows(
      [
        { field: 'CITY', purpose: 'DIRECTORY', audience: 'SAME_SCHOOL_ALUMNI', version: 1, revoked_at: null, window_end: '2027-01-01T00:00:00Z' },
        { field: 'CITY', purpose: 'DIRECTORY', audience: 'SAME_SCHOOL_ALUMNI', version: 2, revoked_at: '2026-10-01T00:00:00Z', window_end: '2027-01-01T00:00:00Z' },
        { field: 'COUNTRY', purpose: 'MENTORSHIP', audience: 'SAME_SCHOOL_ALUMNI', version: 1, revoked_at: null, window_end: '2026-01-01T00:00:00Z' },
      ],
      new Set(),
      now,
    );
    expect(rows.find((r) => r.field === 'CITY')?.grants).toEqual([
      { key: 'SAME_SCHOOL_ALUMNI|DIRECTORY', text: 'Alumni of this school · Directory: Withdrawn', tone: 'withdrawn' },
    ]);
    expect(rows.find((r) => r.field === 'COUNTRY')?.grants[0].text).toBe('Alumni of this school · Mentorship: Expired');
    // One field's grant never colours another field.
    expect(rows.find((r) => r.field === 'EMPLOYER')?.grants).toEqual([]);
  });

  it('drops visibility entries with unknown fields, audiences or purposes', () => {
    const history = normaliseHistory(
      { visibility: [{ ...industryGrant, audience: 'PUBLIC' }, { ...industryGrant, field: 'SALARY' }, { ...industryGrant, purpose: 'ADS' }] },
      ALUMNI_ID,
    );
    expect(history.visibility).toEqual([]);
  });

  it('shows the denied copy for recorded grants when history is not permitted', async () => {
    mocks.get.mockImplementation(routeGets({ history: denied() }));
    renderWithQuery(<AlumniConsentRecordView alumniId={ALUMNI_ID} />);
    const employer = await screen.findByTestId('field-EMPLOYER');
    expect(await within(employer).findByText('You do not have access to this field')).toBeTruthy();
    expect(within(employer).getByText('Not visible')).toBeTruthy();
    expect(within(employer).queryByText('Not granted')).toBeNull();
  });
});
