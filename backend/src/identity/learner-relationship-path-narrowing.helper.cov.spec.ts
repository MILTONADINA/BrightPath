import { PayloadTooLargeException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  IDENTITY_RELATIONSHIPS_FLAG_ENV,
  LIVE_SET_MAX_ROWS,
} from './learner-relationship-live-set.helper';
import {
  liveRelationshipExistsSql,
  learnerPathAllowed,
  narrowGuardianRecipientPairs,
  narrowLearnersForPath,
  partiesMayProjectLearner,
  PATH_NARROWING_MAX_CANDIDATES,
} from './learner-relationship-path-narrowing.helper';

const ON = { [IDENTITY_RELATIONSHIPS_FLAG_ENV]: 'on' };

describe('relationship path narrowing ceilings', () => {
  it('refuses a candidate list above the path ceiling', async () => {
    const ids = Array.from(
      { length: PATH_NARROWING_MAX_CANDIDATES + 1 },
      (_, i) => `learner-${i}`,
    );
    const reader = {
      guardians: { findMany: jest.fn() },
      learner_relationships: { findMany: jest.fn() },
    };
    await expect(
      narrowLearnersForPath(
        reader as never,
        'tenant-1',
        ['org-1'],
        'user-1',
        ids,
        'learner_summary',
        { env: ON },
      ),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(reader.guardians.findMany).not.toHaveBeenCalled();
  });

  it('refuses a live relationship read that exceeds the row ceiling', async () => {
    const rows = Array.from({ length: LIVE_SET_MAX_ROWS + 1 }, (_, i) => ({
      id: `row-${i}`,
    }));
    const reader = {
      guardians: { findMany: jest.fn().mockResolvedValue([]) },
      organizations: { findMany: jest.fn() },
      learner_relationships: { findMany: jest.fn().mockResolvedValue(rows) },
    };
    await expect(
      narrowLearnersForPath(
        reader as never,
        'tenant-1',
        ['org-1'],
        'user-1',
        ['learner-1'],
        'learner_summary',
        {
          env: ON,
        },
      ),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(reader.learner_relationships.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: { in: ['org-1'] },
        }),
      }),
    );
  });

  it('emits AND FALSE when the decision time is not a date', () => {
    const sql = liveRelationshipExistsSql(
      'tenant-1',
      Prisma.sql`s.id`,
      Prisma.sql`s.organization_id`,
      Prisma.sql`u.id`,
      'learner_summary',
      { env: ON, at: new Date('not-a-date') },
    );
    expect(sql.strings.join('')).toContain('FALSE');
  });
});

describe('relationship path narrowing fail-closed inputs', () => {
  const AT = new Date('2026-11-01T00:00:00.000Z');
  const reader = () => ({
    guardians: {
      findMany: jest.fn().mockResolvedValue([{ id: 'guardian-1' }]),
    },
    organizations: { findMany: jest.fn().mockResolvedValue([{ id: 'org-1' }]) },
    learner_relationships: {
      findMany: jest.fn().mockResolvedValue([
        {
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          learner_id: 'learner-1',
          party_type: 'guardian',
          party_id: 'guardian-1',
          purpose: 'guardian',
          state: 'active',
          effective_from: new Date('2026-01-01T00:00:00.000Z'),
          effective_to: null,
        },
      ]),
    },
  });

  it('returns nothing, without any read, for empty tenant, principal or candidates', async () => {
    const r = reader();
    const call = (tenant: string, user: string, ids: string[]) =>
      narrowLearnersForPath(
        r as never,
        tenant,
        ['org-1'],
        user,
        ids,
        'learner_summary',
        { env: ON, at: AT },
      );
    expect(await call('', 'user-1', ['learner-1'])).toEqual([]);
    expect(await call('tenant-1', '', ['learner-1'])).toEqual([]);
    expect(await call('tenant-1', 'user-1', ['', ''])).toEqual([]);
    expect(r.guardians.findMany).not.toHaveBeenCalled();
  });

  it('returns nothing for a projection no purpose owns and for an invalid decision time', async () => {
    const r = reader();
    expect(
      await narrowLearnersForPath(
        r as never,
        'tenant-1',
        ['org-1'],
        'user-1',
        ['learner-1'],
        'no_such_projection' as never,
        { env: ON, at: AT },
      ),
    ).toEqual([]);
    expect(
      await narrowLearnersForPath(
        r as never,
        'tenant-1',
        ['org-1'],
        'user-1',
        ['learner-1'],
        'learner_summary',
        { env: ON, at: new Date('nope') },
      ),
    ).toEqual([]);
    expect(r.learner_relationships.findMany).not.toHaveBeenCalled();
  });

  it('denies when the explicit school list is empty and does not read relationships', async () => {
    const r = reader();
    expect(
      await narrowLearnersForPath(
        r as never,
        'tenant-1',
        [],
        'user-1',
        ['learner-1'],
        'learner_summary',
        { env: ON, at: AT },
      ),
    ).toEqual([]);
    expect(r.learner_relationships.findMany).not.toHaveBeenCalled();
  });

  it('keeps a learner held through a live guardian relationship, in input order', async () => {
    const r = reader();
    const kept = await narrowLearnersForPath(
      r as never,
      'tenant-1',
      ['org-1'],
      'user-1',
      ['learner-2', 'learner-1'],
      'learner_summary',
      { env: ON, at: AT },
    );
    expect(kept).toEqual(['learner-1']);
  });

  it('partiesMayProjectLearner fails closed on unusable inputs', async () => {
    const r = reader();
    const party = [{ party_type: 'guardian' as const, party_id: 'guardian-1' }];
    const call = (
      parties: typeof party,
      learner: string,
      projection: string,
      orgs: string[] | undefined,
      at: Date,
    ) =>
      partiesMayProjectLearner(
        r as never,
        'tenant-1',
        orgs,
        parties,
        learner,
        projection as never,
        { env: ON, at },
      );
    expect(
      await call(
        [{ party_type: 'guardian', party_id: '' }],
        'learner-1',
        'learner_summary',
        ['org-1'],
        AT,
      ),
    ).toBe(false);
    expect(await call(party, '', 'learner_summary', ['org-1'], AT)).toBe(false);
    expect(
      await call(party, 'learner-1', 'no_such_projection', ['org-1'], AT),
    ).toBe(false);
    expect(
      await call(
        party,
        'learner-1',
        'learner_summary',
        ['org-1'],
        new Date('nope'),
      ),
    ).toBe(false);
    expect(await call(party, 'learner-1', 'learner_summary', [], AT)).toBe(
      false,
    );
    expect(r.learner_relationships.findMany).not.toHaveBeenCalled();
    expect(
      await call(party, 'learner-1', 'learner_summary', ['org-1'], AT),
    ).toBe(true);
    expect(
      await partiesMayProjectLearner(
        r as never,
        'tenant-1',
        ['org-1'],
        [],
        'learner-1',
        'learner_summary',
      ),
    ).toBe(true);
  });

  it('learnerPathAllowed denies an empty learner id and allows a held one', async () => {
    const r = reader();
    expect(
      await learnerPathAllowed(
        r as never,
        'tenant-1',
        ['org-1'],
        'user-1',
        '',
        'learner_summary',
        { env: ON, at: AT },
      ),
    ).toBe(false);
    expect(
      await learnerPathAllowed(
        r as never,
        'tenant-1',
        ['org-1'],
        'user-1',
        'learner-1',
        'learner_summary',
        { env: {}, at: AT },
      ),
    ).toBe(true);
  });

  it('narrowGuardianRecipientPairs drops pairs missing an id and keeps held ones', async () => {
    const r = reader();
    r.guardians.findMany.mockResolvedValue([{ id: 'guardian-1' }]);
    const pairs = [
      { userId: 'user-1', learnerId: 'learner-1' },
      { userId: '', learnerId: 'learner-1' },
      { userId: 'user-1', learnerId: '' },
      { userId: 'user-1', learnerId: 'learner-9' },
    ];
    const out = await narrowGuardianRecipientPairs(
      r as never,
      'tenant-1',
      ['org-1'],
      pairs,
      'learner_summary',
      { env: ON, at: AT },
    );
    expect(out).toEqual([{ userId: 'user-1', learnerId: 'learner-1' }]);
    expect(
      await narrowGuardianRecipientPairs(
        r as never,
        'tenant-1',
        ['org-1'],
        pairs,
        'learner_summary',
        { env: {} },
      ),
    ).toEqual(pairs);
  });
});
