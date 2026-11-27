import { PrismaService } from '../prisma/prisma.service';
import { UserConsentPurpose } from './dto/user-consent-history.dto';
import { UserConsentHistoryService } from './user-consent-history.service';
import {
  ALUMNUS,
  buildConsentWorld,
  ROW_NOW,
  SCHOOL,
  STUDENT,
} from '../alumni/alumni-consent-fake.spec-helper';
import { linkAward } from '../alumni/alumni-award-links.helper';
import { putContactPoint } from '../alumni/alumni-contact-points.helper';
import { readProfileHistory } from '../alumni/alumni-profile-history.helper';

describe('UserConsentHistoryService', () => {
  const tx = { $queryRaw: jest.fn() };
  const prisma = {
    $queryRaw: jest.fn(),
    $transaction: jest.fn((callback: (client: typeof tx) => unknown) =>
      callback(tx),
    ),
  };
  const service = new UserConsentHistoryService(
    prisma as unknown as PrismaService,
  );

  beforeEach(() => jest.clearAllMocks());

  it('binds history reads to the JWT user id', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{ id: 'consent-1' }]);

    await expect(service.listOwn('jwt-user-id')).resolves.toEqual([
      { id: 'consent-1' },
    ]);

    const [strings, ...values] = prisma.$queryRaw.mock.calls[0];
    expect(Array.from(strings).join(' ')).toContain('WHERE user_id =');
    expect(values).toContain('jwt-user-id');
  });

  it('appends every decision atomically with server-owned identity context', async () => {
    tx.$queryRaw
      .mockResolvedValueOnce([{ id: 'privacy-row' }])
      .mockResolvedValueOnce([{ id: 'terms-row' }]);

    await expect(
      service.recordOwn('jwt-user', 'jwt-tenant', '203.0.113.8', [
        {
          purpose: UserConsentPurpose.PRIVACY_POLICY,
          version: '2026-05-29',
          accepted: true,
        },
        {
          purpose: UserConsentPurpose.TERMS_OF_SERVICE,
          version: '2026-05-29',
          accepted: false,
        },
      ]),
    ).resolves.toEqual([{ id: 'privacy-row' }, { id: 'terms-row' }]);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
    for (const [query] of tx.$queryRaw.mock.calls) {
      expect(query.strings.join(' ')).toContain(
        'INSERT INTO public.user_consents',
      );
      expect(query.values).toEqual(
        expect.arrayContaining(['jwt-user', 'jwt-tenant', '203.0.113.8']),
      );
    }
  });

  it('keeps pre-tenant signup consent nullable without accepting client identity', async () => {
    tx.$queryRaw.mockResolvedValueOnce([{ id: 'signup-row' }]);
    await service.recordOwn('jwt-user', null, null, [
      {
        purpose: UserConsentPurpose.PRIVACY_POLICY,
        version: '2026-05-29',
        accepted: true,
      },
    ]);
    const query = tx.$queryRaw.mock.calls[0][0];
    expect(query.values).toEqual(
      expect.arrayContaining(['jwt-user', null, 'privacy_policy']),
    );
  });
});

/**
 * BPB-ALUMNI-PROFILE-CONSENT (feature 50) D3 anchor (FR-004, FR-006, FR-014,
 * US-50.5). The user consent history service keeps a generic append-only
 * ledger; the alumni version streams are kept by the alumni helpers, which
 * this case drives against the in-memory Prisma double.
 */
describe('BPB-ALUMNI-PROFILE-CONSENT', () => {
  it('primitive BP-BLUEPRINT-0694-AC-001 versions identity awards contacts and visibility independently while graduation history stays immutable', async () => {
    const { db, deps, subject, grantField } = await buildConsentWorld();
    deps.ports.awardFacts.mockImplementation(
      async (tenantId: string, awardRef: string) => ({
        award_ref: awardRef,
        tenant_id: tenantId,
        organization_id: SCHOOL,
        student_id: STUDENT,
        label: `Award ${awardRef}`,
        issued_period: '2024',
        immutable: true,
      }),
    );
    const identityBefore = { ...db.alumni.rows[0] };

    await linkAward(deps, subject, {
      award_ref: 'award-diploma',
      award_version: 1,
      intent_id: 'award-1',
    });
    await linkAward(deps, subject, {
      award_ref: 'award-certificate',
      award_version: 3,
      intent_id: 'award-2',
    });
    await putContactPoint(deps, subject, 'EMAIL', {
      value: 'first@example.com',
      purpose: 'MENTORSHIP',
      intent_id: 'contact-1',
      expected_version: 0,
    });
    await putContactPoint(deps, subject, 'EMAIL', {
      value: 'revised@example.com',
      purpose: 'MENTORSHIP',
      intent_id: 'contact-2',
      expected_version: 1,
    });
    await grantField('CITY');

    // Graduation history and identity are untouched by the other streams.
    expect(db.alumni.rows).toHaveLength(1);
    expect(db.alumni.rows[0]).toEqual(identityBefore);
    expect(db.alumni.rows[0]).toMatchObject({
      graduation_year: 2024,
      degree_obtained: 'Legacy copy',
      identity_version: 1,
    });

    const history = await readProfileHistory(deps, subject);
    expect(history.identity).toEqual({ alumni_id: ALUMNUS, version: 1 });
    // Two awards are two exact associations.
    expect(
      history.awards.map((a) => [a.award_ref, a.award_version]),
    ).toEqual([
      ['award-certificate', 3],
      ['award-diploma', 1],
    ]);
    // The contact stream has two versions; the first is superseded, not lost.
    expect(history.contacts.map((c) => c.version)).toEqual([2, 1]);
    expect(history.contacts[0].superseded_at ?? null).toBeNull();
    expect(history.contacts[1].superseded_at).toEqual(ROW_NOW);
    expect(JSON.stringify(history)).not.toContain('@example.com');
    // Visibility is its own stream at its own version.
    expect(history.visibility).toEqual([
      expect.objectContaining({
        field: 'CITY',
        purpose: 'DIRECTORY',
        audience: 'STAFF',
        version: 1,
      }),
    ]);
    // No stream wrote into another.
    expect(history.purpose_grants).toEqual([]);
    expect(history.directory).toEqual([]);
    expect(history.free_text).toEqual([]);
    expect(history.external_profiles).toEqual([]);

    // A revised contact bumps only the contact stream.
    await putContactPoint(deps, subject, 'EMAIL', {
      value: 'third@example.com',
      purpose: 'MENTORSHIP',
      intent_id: 'contact-3',
      expected_version: 2,
    });
    const after = await readProfileHistory(deps, subject);
    expect(after.contacts.map((c) => c.version)).toEqual([3, 2, 1]);
    expect(after.awards).toEqual(history.awards);
    expect(after.visibility).toEqual(history.visibility);
    expect(after.identity).toEqual(history.identity);
    expect(db.alumni.rows[0]).toEqual(identityBefore);
  });
});
