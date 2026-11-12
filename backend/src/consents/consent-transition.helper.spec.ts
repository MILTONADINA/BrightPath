import { Prisma } from '@prisma/client';
import {
  grantTenantConsent,
  revokeTenantConsent,
} from './consent-transition.helper';
import {
  ALUMNUS,
  buildConsentWorld,
  ROW_NOW,
  ROW_WINDOW,
  SCHOOL,
  TENANT,
} from '../alumni/alumni-consent-fake.spec-helper';
import type { AlumniConsentCtx } from '../alumni/alumni-consent-context.helper';
import {
  filterAuthorizedAlumni,
  isPurposeAuthorized,
  putPurposeGrant,
  readPurposeGrantStates,
  revokePurposeGrant,
} from '../alumni/alumni-purpose-grants.helper';
import { ALUMNI_PURPOSES } from '../common/graph-alumni-profile-consent-policy-helper';

const staffOf = (ctx: AlumniConsentCtx): AlumniConsentCtx => ({
  ...ctx,
  actorKind: 'STAFF',
});

function textOf(query: unknown): string {
  return ((query as Prisma.Sql).strings ?? []).join(' ').replace(/\s+/g, ' ');
}

describe('tenant consent transition serialization', () => {
  type Ledger = {
    active: number;
    markers: number;
    grantWrites: number;
    markerWrites: number;
  };

  function harness(initial: Partial<Ledger> = {}) {
    const ledger: Ledger = {
      active: 0,
      markers: 0,
      grantWrites: 0,
      markerWrites: 0,
      ...initial,
    };
    let lockTail = Promise.resolve();

    const prisma = {
      $transaction: jest.fn(
        async (operation: (tx: unknown) => Promise<void>) => {
          let release: (() => void) | undefined;
          const tx = {
            $executeRaw: jest.fn(async (query: Prisma.Sql) => {
              const sql = textOf(query);
              if (sql.includes('pg_advisory_xact_lock')) {
                const predecessor = lockTail;
                lockTail = new Promise<void>((resolve) => {
                  release = resolve;
                });
                await predecessor;
                return 0;
              }
              if (sql.includes('UPDATE public.data_processing_consents')) {
                if (ledger.active === 0) return 0;
                ledger.active = 0;
                return 1;
              }
              if (sql.includes('VALUES') && sql.includes('true')) {
                ledger.active += 1;
                ledger.grantWrites += 1;
                return 1;
              }
              if (sql.includes('VALUES') && sql.includes('false')) {
                ledger.markers += 1;
                ledger.markerWrites += 1;
                return 1;
              }
              throw new Error(`Unexpected SQL: ${sql}`);
            }),
            $queryRaw: jest.fn(async (query: Prisma.Sql) => {
              const sql = textOf(query);
              // Yield once so removing the lock lets both operations observe the
              // same pre-state before either write.
              await Promise.resolve();
              if (sql.includes('granted = true')) {
                return ledger.active > 0 ? [{ id: 'active-tag' }] : [];
              }
              if (sql.includes('granted = false')) {
                return ledger.markers > 0 ? [{ id: 'marker-tag' }] : [];
              }
              throw new Error(`Unexpected SQL: ${sql}`);
            }),
          };
          try {
            await operation(tx);
          } finally {
            release?.();
          }
        },
      ),
    };
    return { prisma: prisma as never, ledger };
  }

  it('serializes two concurrent grants into one active row', async () => {
    const { prisma, ledger } = harness();
    await Promise.all([
      grantTenantConsent(prisma, 'tenant-A', 'user-A', 'sms'),
      grantTenantConsent(prisma, 'tenant-A', 'user-A', 'sms'),
    ]);

    expect(ledger.active).toBe(1);
    expect(ledger.grantWrites).toBe(1);
  });

  it('serializes two concurrent never-granted revokes into one marker', async () => {
    const { prisma, ledger } = harness();
    await Promise.all([
      revokeTenantConsent(prisma, 'tenant-A', 'user-A', 'sms'),
      revokeTenantConsent(prisma, 'tenant-A', 'user-A', 'sms'),
    ]);

    expect(ledger.markers).toBe(1);
    expect(ledger.markerWrites).toBe(1);
  });

  it('preserves a legitimate grant and a legitimate active-row revoke', async () => {
    const grant = harness();
    await grantTenantConsent(grant.prisma, 'tenant-A', 'user-A', 'email');
    expect(grant.ledger.active).toBe(1);
    expect(grant.ledger.grantWrites).toBe(1);

    const revoke = harness({ active: 1 });
    await revokeTenantConsent(revoke.prisma, 'tenant-A', 'user-A', 'email');
    expect(revoke.ledger.active).toBe(0);
    expect(revoke.ledger.markers).toBe(0);
  });
});

/**
 * BPB-ALUMNI-PROFILE-CONSENT (feature 50) D3 anchor (FR-010, FR-015,
 * US-50.4). The tenant ledger transitions above have no alumni path; alumni
 * purpose grants transition through the append-only grant versioning helper,
 * exercised here against the in-memory Prisma double.
 */
describe('BPB-ALUMNI-PROFILE-CONSENT', () => {
  it('primitive BP-BLUEPRINT-0690-AC-001 creates independent mentorship recruitment research and fundraising grants with default none and revokes one without restoring it from a donation', async () => {
    const { db, deps, subject } = await buildConsentWorld();
    const stateOf = async () =>
      Object.fromEntries(
        (await readPurposeGrantStates(deps, subject))
          .filter((s) => s.purpose !== 'DIRECTORY')
          .map((s) => [s.purpose, s.state]),
      );

    // Default none for every purpose.
    expect(await stateOf()).toEqual({
      MENTORSHIP: 'NONE',
      RECRUITMENT: 'NONE',
      RESEARCH: 'NONE',
      FUNDRAISING: 'NONE',
    });

    // Granting one purpose never creates another.
    await putPurposeGrant(deps, subject, 'MENTORSHIP', {
      ...ROW_WINDOW,
      audience: 'STAFF',
      expected_version: 0,
      intent_id: 'g-MENTORSHIP',
    });
    expect(await stateOf()).toEqual({
      MENTORSHIP: 'GRANTED',
      RECRUITMENT: 'NONE',
      RESEARCH: 'NONE',
      FUNDRAISING: 'NONE',
    });
    for (const purpose of ['RECRUITMENT', 'RESEARCH', 'FUNDRAISING'] as const) {
      await putPurposeGrant(deps, subject, purpose, {
        ...ROW_WINDOW,
        audience: 'STAFF',
        expected_version: 0,
        intent_id: `g-${purpose}`,
      });
    }
    expect(db.alumni_purpose_grants.rows.map((r) => r.purpose).sort()).toEqual(
      [...ALUMNI_PURPOSES].sort(),
    );
    expect(db.alumni_purpose_grants.rows.every((r) => r.version === 1)).toBe(
      true,
    );

    // Revoke one: a new version, a withdrawal event for that purpose only.
    await revokePurposeGrant(deps, subject, 'FUNDRAISING', {
      expected_version: 1,
      intent_id: 'rv-FUNDRAISING',
    });
    expect(db.alumni_purpose_grants.rows).toHaveLength(5);
    expect(db.alumni_grant_withdrawal_events.rows).toEqual([
      expect.objectContaining({
        purpose: 'FUNDRAISING',
        grant_version: 2,
        cause: 'REVOKED',
      }),
    ]);

    // A later donation restores nothing.
    db.alumni_contributions.rows.push({
      id: 'gift-after-revoke',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      alumni_id: ALUMNUS,
      amount: '500.00',
      currency: 'GHS',
    });
    expect(await stateOf()).toEqual({
      MENTORSHIP: 'GRANTED',
      RECRUITMENT: 'GRANTED',
      RESEARCH: 'GRANTED',
      FUNDRAISING: 'WITHDRAWN',
    });
    for (const purpose of ALUMNI_PURPOSES) {
      expect(
        await isPurposeAuthorized(deps, subject, purpose, 'STAFF', ROW_NOW),
      ).toBe(purpose !== 'FUNDRAISING');
    }
    expect(
      await filterAuthorizedAlumni(
        deps,
        { tenantId: TENANT, organizationId: SCHOOL },
        [ALUMNUS],
        'FUNDRAISING',
        'STAFF',
        ROW_NOW,
      ),
    ).toEqual([]);
    // Staff cannot re-grant it on the strength of the donation.
    await expect(
      putPurposeGrant(deps, staffOf(subject), 'FUNDRAISING', {
        ...ROW_WINDOW,
        audience: 'STAFF',
        expected_version: 2,
        intent_id: 'staff-regrant',
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.CONSENT.REQUIRED' });
    expect(db.alumni_purpose_grants.rows).toHaveLength(5);
  });
});
