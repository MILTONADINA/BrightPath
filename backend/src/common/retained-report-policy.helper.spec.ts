import { readFileSync } from 'fs';
import { join } from 'path';
import {
  FIRST_SCHOOL_PORTAL_V1_RETENTION,
  offlineReportAction,
  retainReport,
  type RetainedReportRecord,
  type ReleaseRetentionProfile,
} from './retained-report-policy.helper';

/**
 * FR-017 (BPB-API-COHORT-EXPORT, BP-EXPORT-RETRIEVE-001): a retained encrypted
 * report shows its as-of identity, locks or purges on expiry or revocation, and
 * offline viewing never renews authority. V1 approves no retention.
 */

const PROFILE_DOC = join(
  __dirname,
  '..',
  '..',
  '..',
  'docs',
  'product',
  'release-profiles',
  'FIRST_SCHOOL_PORTAL_V1.md',
);

const APPROVED: ReleaseRetentionProfile = {
  profileId: 'TEST_PROFILE_WITH_RETENTION',
  retainedOfflineReportsApproved: true,
};

const ASOF = new Date('2026-11-10T09:30:00.000Z');
const EXPIRES = new Date('2026-11-17T09:30:00.000Z');

const record: RetainedReportRecord = {
  reportId: 'report-1',
  asOf: ASOF,
  expiresAt: EXPIRES,
  revokedAt: null,
};

describe('FR-017 retained offline report', () => {
  it('FR-017 FIRST_SCHOOL_PORTAL_V1 approves no retention and refuses to retain a report', () => {
    expect(
      FIRST_SCHOOL_PORTAL_V1_RETENTION.retainedOfflineReportsApproved,
    ).toBe(false);
    expect(() =>
      retainReport(FIRST_SCHOOL_PORTAL_V1_RETENTION, record),
    ).toThrow('not approved in this profile');
  });

  it('FR-017 the profile document states the portal is online-only, so no retained report exists in V1', () => {
    expect(readFileSync(PROFILE_DOC, 'utf8')).toContain(
      '**Online-only.** No enabled journey has an offline portion',
    );
  });

  it('FR-017 an approved retained report must expire after its as-of time', () => {
    expect(() =>
      retainReport(APPROVED, { ...record, expiresAt: ASOF }),
    ).toThrow('must expire after its as-of time');
    expect(retainReport(APPROVED, record)).toEqual(record);
  });

  it('FR-017 an offline view shows the as-of identity and never renews authority', () => {
    const action = offlineReportAction({
      profile: APPROVED,
      record,
      now: new Date('2026-11-11T00:00:00.000Z'),
    });
    expect(action).toEqual({
      action: 'VIEW',
      asOf: ASOF.toISOString(),
      renewsAuthority: false,
    });
  });

  it('FR-017 expiry locks and purges the stored copy', () => {
    expect(
      offlineReportAction({ profile: APPROVED, record, now: EXPIRES }),
    ).toEqual({ action: 'PURGE', reason: 'EXPIRED', renewsAuthority: false });
  });

  it('FR-017 revocation locks and purges the stored copy before expiry', () => {
    const revoked = {
      ...record,
      revokedAt: new Date('2026-11-12T00:00:00.000Z'),
    };
    expect(
      offlineReportAction({
        profile: APPROVED,
        record: revoked,
        now: new Date('2026-11-12T01:00:00.000Z'),
      }),
    ).toEqual({ action: 'PURGE', reason: 'REVOKED', renewsAuthority: false });
  });

  it('FR-017 a report held under a profile without retention is purged, never shown', () => {
    expect(
      offlineReportAction({
        profile: FIRST_SCHOOL_PORTAL_V1_RETENTION,
        record,
        now: ASOF,
      }),
    ).toEqual({
      action: 'PURGE',
      reason: 'NOT_APPROVED',
      renewsAuthority: false,
    });
  });
});
