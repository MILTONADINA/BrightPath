import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { TimetableVersionViewService } from './timetable-version-view.service';
import { dstTransitionDates } from './timetable-version-view.helper';
import {
  ACTOR,
  makePrisma,
  ORG,
  PERIOD,
  PUBLISHED_ROW,
  SCOPE,
  SLOT,
  TENANT,
  VERSION,
} from './timetable-version.spec-helper';

const STAFF = '00000000-0000-4000-8000-000000000801';

async function build() {
  const prisma = makePrisma();
  prisma.terms.findFirst.mockImplementation(
    (args: { where: { is_current?: boolean } }) =>
      Promise.resolve(
        args.where.is_current
          ? { id: PERIOD }
          : {
              start_date: new Date('2026-09-01T00:00:00Z'),
              end_date: new Date('2026-12-15T00:00:00Z'),
            },
      ),
  );
  prisma.staff.findFirst.mockResolvedValue({ id: STAFF });
  prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
    version_id: VERSION,
    pointer_version: 4,
  });
  prisma.timetable_versions.findFirst.mockResolvedValue(PUBLISHED_ROW);
  prisma.timetable_withdrawals.findFirst.mockResolvedValue(null);
  prisma.timetable_version_slots.findMany.mockResolvedValue([SLOT]);
  const module = await Test.createTestingModule({
    providers: [
      TimetableVersionViewService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return { prisma, service: module.get(TimetableVersionViewService) };
}

const refusal = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    if (error instanceof HttpException) {
      return {
        status: error.getStatus(),
        code: (error.getResponse() as { code?: string }).code,
      };
    }
    throw error;
  }
  return null;
};

const NONE = { status: 404, code: ErrorCode.TIMETABLE_NO_PUBLISHED_VERSION };

describe('FR-013 / US-89.6 view returns the one published version with its freshness', () => {
  it('FR-013 returns version id, school timezone, observation time and freshness with school-local slots', async () => {
    const { service } = await build();
    const view = await service.current(ACTOR, TENANT, SCOPE, {});
    expect(view.version).toEqual({
      id: VERSION,
      version_no: 1,
      state: 'published',
      period_id: PERIOD,
      school_timezone: 'Africa/Nairobi',
    });
    expect(view.freshness).toMatchObject({
      state: 'live',
      custody_minutes: 1440,
      cache_expired: false,
      withdrawal: null,
      published_at: '2026-09-02T09:00:00.000Z',
    });
    expect(new Date(view.freshness.observed_at).getTime()).toBeLessThanOrEqual(
      Date.now(),
    );
    expect(view.slots).toEqual([
      expect.objectContaining({
        slot_no: 1,
        local_day: 1,
        local_start: '08:00',
        local_end: '08:40',
        local_date_from: '2026-09-07',
        local_date_to: '2026-09-28',
        dst_affected: false,
        staff_ids: [STAFF],
      }),
    ]);
    expect(view.labels.dst_transition_dates).toEqual([]);
  });

  it('FR-013 labels the daylight-saving dates and the slots a clock change falls into', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue({
      ...PUBLISHED_ROW,
      school_timezone: 'Europe/London',
    });
    prisma.terms.findFirst.mockResolvedValue({
      start_date: new Date('2027-03-01T00:00:00Z'),
      end_date: new Date('2027-04-30T00:00:00Z'),
    });
    prisma.timetable_version_slots.findMany.mockResolvedValue([
      {
        ...SLOT,
        local_date_from: new Date('2027-03-21T00:00:00Z'),
        local_date_to: new Date('2027-04-04T00:00:00Z'),
      },
      {
        ...SLOT,
        slot_no: 2,
        local_date_from: new Date('2027-04-05T00:00:00Z'),
        local_date_to: new Date('2027-04-19T00:00:00Z'),
      },
    ]);
    const view = await service.current(ACTOR, TENANT, SCOPE, {
      period_id: PERIOD,
    });
    expect(view.labels.dst_transition_dates).toEqual(['2027-03-28']);
    expect(view.slots.map((s) => s.dst_affected)).toEqual([true, false]);
  });

  it('FR-013 an empty timetable says none is published, not an empty week', async () => {
    const { prisma, service } = await build();
    prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
      version_id: null,
      pointer_version: 5,
    });
    expect(await refusal(service.current(ACTOR, TENANT, SCOPE, {}))).toEqual(
      NONE,
    );
    prisma.timetable_publication_pointer.findFirst.mockResolvedValue(null);
    expect(await refusal(service.current(ACTOR, TENANT, SCOPE, {}))).toEqual(
      NONE,
    );
  });

  it('FR-013 a revoked teacher assignment and a foreign school get the same generic answer and reveal nothing', async () => {
    const { prisma, service } = await build();
    prisma.staff.findFirst.mockResolvedValue(null);
    expect(await refusal(service.current(ACTOR, TENANT, SCOPE, {}))).toEqual(
      NONE,
    );
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: TENANT,
      organization_id: 'other-school',
      school_id: null,
    });
    expect(
      await refusal(service.current(ACTOR, TENANT, SCOPE, { scope: 'school' })),
    ).toEqual(NONE);
    expect(prisma.timetable_version_slots.findMany).not.toHaveBeenCalled();
  });

  it('FR-013 a teacher is shown only their own slots and no co-teacher ids', async () => {
    const { prisma, service } = await build();
    prisma.timetable_version_slots.findMany.mockResolvedValue([
      { ...SLOT, staff_ids: [STAFF, 'co-teacher'] },
    ]);
    const view = await service.current(ACTOR, TENANT, SCOPE, {});
    expect(
      prisma.timetable_version_slots.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      version_id: VERSION,
      staff_ids: { has: STAFF },
    });
    expect(view.slots[0].staff_ids).toEqual([STAFF]);
  });

  it('FR-013 pages at most 100 slots with a keyset cursor', async () => {
    const { prisma, service } = await build();
    prisma.timetable_version_slots.findMany.mockResolvedValue([
      SLOT,
      { ...SLOT, slot_no: 2 },
      { ...SLOT, slot_no: 3 },
    ]);
    const view = await service.current(ACTOR, TENANT, SCOPE, {
      scope: 'school',
      limit: 2,
      cursor: 0,
    });
    expect(view.meta).toEqual({ limit: 2, hasMore: true, nextCursor: 2 });
    expect(
      prisma.timetable_version_slots.findMany.mock.calls[0][0],
    ).toMatchObject({ take: 3 });
    expect(
      prisma.timetable_version_slots.findMany.mock.calls[0][0].where.staff_ids,
    ).toBeUndefined();
    const capped = await service.current(ACTOR, TENANT, SCOPE, {
      scope: 'school',
      limit: 100,
    });
    expect(capped.meta.limit).toBe(100);
  });
});

describe('FR-015 view reads only published rows through the pointer: never a draft or withdrawn version', () => {
  it('FR-015 the version read is predicated on state = published, tenant and school', async () => {
    const { prisma, service } = await build();
    await service.current(ACTOR, TENANT, SCOPE, {});
    expect(prisma.timetable_versions.findFirst.mock.calls[0][0].where).toEqual({
      id: VERSION,
      tenant_id: TENANT,
      organization_id: ORG,
      state: 'published',
    });
  });

  it('FR-015 a pointer that references a version which is no longer published returns nothing', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue(null);
    expect(await refusal(service.current(ACTOR, TENANT, SCOPE, {}))).toEqual(
      NONE,
    );
  });

  it('FR-015 returns the superseding version once the pointer has moved', async () => {
    const { prisma, service } = await build();
    prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
      version_id: 'v2',
      pointer_version: 5,
    });
    prisma.timetable_versions.findFirst.mockResolvedValue({
      ...PUBLISHED_ROW,
      id: 'v2',
      version_no: 2,
    });
    const view = await service.current(ACTOR, TENANT, SCOPE, {});
    expect(view.version).toMatchObject({
      id: 'v2',
      version_no: 2,
      state: 'published',
    });
  });
});

describe('FR-016 / US-89.7 a withdrawal is visible as notice, then the version is unavailable', () => {
  it('FR-016 before the effective time the view carries the withdrawal notice', async () => {
    const { prisma, service } = await build();
    prisma.timetable_withdrawals.findFirst.mockResolvedValue({
      effective_at: new Date(Date.now() + 3_600_000),
      notice_message: 'Replaced soon',
    });
    const view = await service.current(ACTOR, TENANT, SCOPE, {});
    expect(view.freshness.state).toBe('withdrawal_scheduled');
    expect(view.freshness.withdrawal?.notice_message).toBe('Replaced soon');
  });

  it('FR-016 after the effective time the view returns none and never the draft', async () => {
    const { prisma, service } = await build();
    prisma.timetable_withdrawals.findFirst.mockResolvedValue({
      effective_at: new Date(Date.now() - 1000),
      notice_message: null,
    });
    expect(await refusal(service.current(ACTOR, TENANT, SCOPE, {}))).toEqual(
      NONE,
    );
    expect(prisma.timetable_version_slots.findMany).not.toHaveBeenCalled();
  });
});

describe('FR-014 custody label and scoped full resync on a cursor gap (server side)', () => {
  it('FR-014 labels a cache older than the custody boundary as expired and states the boundary', async () => {
    const { service } = await build();
    const old = new Date(Date.now() - 3 * 86_400_000).toISOString();
    const view = await service.current(ACTOR, TENANT, SCOPE, {
      cache_observed_at: old,
    });
    expect(view.freshness.cache_expired).toBe(true);
    expect(view.freshness.custody_minutes).toBe(1440);
    const fresh = await service.current(ACTOR, TENANT, SCOPE, {
      cache_observed_at: new Date().toISOString(),
    });
    expect(fresh.freshness.cache_expired).toBe(false);
  });

  it('FR-014 a cursor gap requires a scoped full resync; the next or same version does not', async () => {
    const { service } = await build();
    expect(
      (
        await service.current(ACTOR, TENANT, SCOPE, {
          since_pointer_version: 1,
        })
      ).resync,
    ).toEqual({
      required: true,
      reason: 'cursor_gap',
      pointer_version: 4,
    });
    expect(
      (
        await service.current(ACTOR, TENANT, SCOPE, {
          since_pointer_version: 3,
        })
      ).resync.required,
    ).toBe(false);
    expect(
      (
        await service.current(ACTOR, TENANT, SCOPE, {
          since_pointer_version: 4,
        })
      ).resync.required,
    ).toBe(false);
    expect(
      (await service.current(ACTOR, TENANT, SCOPE, {})).resync.required,
    ).toBe(false);
  });

  it('FR-014 a policy with no custody value yields no expiry claim', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue({
      ...PUBLISHED_ROW,
      policy_versions: {},
    });
    const view = await service.current(ACTOR, TENANT, SCOPE, {
      cache_observed_at: '2020-01-01T00:00:00Z',
    });
    expect(view.freshness).toMatchObject({
      custody_minutes: null,
      custody_expires_at: null,
      cache_expired: false,
    });
  });
});

describe('FR-013 DST transitions are computed per concrete date, never a fixed offset', () => {
  it('finds the forward and backward changes in a zone with daylight saving and none in Nairobi', () => {
    const from = new Date('2027-03-01T00:00:00Z');
    expect(
      dstTransitionDates(
        'Europe/London',
        from,
        new Date('2027-04-30T00:00:00Z'),
      ),
    ).toEqual(['2027-03-28']);
    expect(
      dstTransitionDates(
        'Europe/London',
        new Date('2027-10-01T00:00:00Z'),
        new Date('2027-11-30T00:00:00Z'),
      ),
    ).toEqual(['2027-10-31']);
    expect(
      dstTransitionDates(
        'Africa/Nairobi',
        from,
        new Date('2027-12-31T00:00:00Z'),
      ),
    ).toEqual([]);
  });
});

describe('BP-TIMETABLE-VIEW-001 view rows FR-013 FR-014 FR-015 and US-89.6', () => {
  it('BP-TIMETABLE-VIEW-001 FR-013: the projection names version, timezone, observation time and freshness, and an unauthorized caller gets the same answer as an empty timetable', async () => {
    const { prisma, service } = await build();
    const view = await service.current(ACTOR, TENANT, SCOPE, {});
    expect(view.version).toMatchObject({
      id: VERSION,
      school_timezone: 'Africa/Nairobi',
    });
    expect(Number.isNaN(Date.parse(view.freshness.observed_at))).toBe(false);
    expect(view.freshness.state).toBe('live');
    // empty
    prisma.timetable_publication_pointer.findFirst.mockResolvedValue(null);
    const empty = await refusal(service.current(ACTOR, TENANT, SCOPE, {}));
    // revoked assignment
    prisma.timetable_publication_pointer.findFirst.mockResolvedValue({
      version_id: VERSION,
      pointer_version: 4,
    });
    prisma.staff.findFirst.mockResolvedValue(null);
    const revoked = await refusal(service.current(ACTOR, TENANT, SCOPE, {}));
    expect(revoked).toEqual(empty);
    expect(empty).toEqual(NONE);
    // cross-school: the pointer is looked up inside the caller school only
    prisma.staff.findFirst.mockResolvedValue({ id: STAFF });
    await service.current(ACTOR, TENANT, SCOPE, {});
    const pointerWhere =
      prisma.timetable_publication_pointer.findFirst.mock.calls.at(-1)[0].where;
    expect(pointerWhere).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
    });
  });

  it('BP-TIMETABLE-VIEW-001 FR-014 server side only: a cache past the custody boundary is labelled expired (client lock/purge is not covered), a cursor gap forces a scoped full resync and an unknown boundary makes no expiry claim', async () => {
    const { prisma, service } = await build();
    const justInside = new Date(Date.now() - 1439 * 60_000).toISOString();
    const justOutside = new Date(Date.now() - 1441 * 60_000).toISOString();
    expect(
      (
        await service.current(ACTOR, TENANT, SCOPE, {
          cache_observed_at: justInside,
        })
      ).freshness.cache_expired,
    ).toBe(false);
    expect(
      (
        await service.current(ACTOR, TENANT, SCOPE, {
          cache_observed_at: justOutside,
        })
      ).freshness.cache_expired,
    ).toBe(true);
    const gap = await service.current(ACTOR, TENANT, SCOPE, {
      since_pointer_version: 2,
    });
    expect(gap.resync).toEqual({
      required: true,
      reason: 'cursor_gap',
      pointer_version: 4,
    });
    prisma.timetable_versions.findFirst.mockResolvedValue({
      ...PUBLISHED_ROW,
      policy_versions: {},
    });
    const unknown = await service.current(ACTOR, TENANT, SCOPE, {
      cache_observed_at: '2020-01-01T00:00:00Z',
    });
    expect(unknown.freshness.cache_expired).toBe(false);
    expect(unknown.freshness.custody_expires_at).toBeNull();
  });

  it('BP-TIMETABLE-VIEW-001 FR-015: only a published row reached through the pointer is returned, never a draft, and the version is never written', async () => {
    const { prisma, service } = await build();
    await service.current(ACTOR, TENANT, SCOPE, {});
    for (const [args] of prisma.timetable_versions.findFirst.mock.calls) {
      expect(args.where.state).toBe('published');
    }
    prisma.timetable_versions.findFirst.mockResolvedValue(null);
    expect(await refusal(service.current(ACTOR, TENANT, SCOPE, {}))).toEqual(
      NONE,
    );
    expect(prisma.timetable_versions.updateMany).not.toHaveBeenCalled();
  });

  it('BP-TIMETABLE-VIEW-001 US-89.6: empty, DST, stale, revoked and cross-school views are labelled or generically denied and the schedule is never read when denied', async () => {
    const { prisma, service } = await build();
    prisma.timetable_versions.findFirst.mockResolvedValue({
      ...PUBLISHED_ROW,
      school_timezone: 'Europe/London',
    });
    prisma.terms.findFirst.mockResolvedValue({
      start_date: new Date('2027-03-01T00:00:00Z'),
      end_date: new Date('2027-04-30T00:00:00Z'),
    });
    const dst = await service.current(ACTOR, TENANT, SCOPE, {
      period_id: PERIOD,
      cache_observed_at: '2020-01-01T00:00:00Z',
    });
    expect(dst.labels.dst_transition_dates).toEqual(['2027-03-28']);
    expect(dst.freshness.cache_expired).toBe(true);
    prisma.timetable_version_slots.findMany.mockClear();
    prisma.staff.findFirst.mockResolvedValue(null);
    expect(await refusal(service.current(ACTOR, TENANT, SCOPE, {}))).toEqual(
      NONE,
    );
    prisma.staff.findFirst.mockResolvedValue({ id: STAFF });
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: TENANT,
      organization_id: 'other-school',
      school_id: null,
    });
    expect(
      await refusal(service.current(ACTOR, TENANT, SCOPE, { scope: 'school' })),
    ).toEqual(NONE);
    expect(prisma.timetable_version_slots.findMany).not.toHaveBeenCalled();
  });
});

describe('BP-TIMETABLE-WITHDRAW-001 view side of FR-016 and US-89.7', () => {
  it('BP-TIMETABLE-WITHDRAW-001 FR-016: a scheduled withdrawal shows its notice, then at the effective time the view is unavailable and no slot is read', async () => {
    const { prisma, service } = await build();
    prisma.timetable_withdrawals.findFirst.mockResolvedValue({
      effective_at: new Date(Date.now() + 3_600_000),
      notice_message: 'Moving rooms',
    });
    const before = await service.current(ACTOR, TENANT, SCOPE, {});
    expect(before.freshness.withdrawal?.notice_message).toBe('Moving rooms');
    expect(before.freshness.state).toBe('withdrawal_scheduled');
    prisma.timetable_version_slots.findMany.mockClear();
    prisma.timetable_withdrawals.findFirst.mockResolvedValue({
      effective_at: new Date(Date.now() - 1),
      notice_message: 'Moving rooms',
    });
    expect(await refusal(service.current(ACTOR, TENANT, SCOPE, {}))).toEqual(
      NONE,
    );
    expect(prisma.timetable_version_slots.findMany).not.toHaveBeenCalled();
    expect(
      prisma.timetable_withdrawals.findFirst.mock.calls.at(-1)[0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      kind: 'withdraw',
    });
  });

  it('BP-TIMETABLE-WITHDRAW-001 US-89.7: a stale cache is labelled expired before the effective time and the view is unavailable after it regardless of cache_observed_at, never replaced by a draft', async () => {
    const { prisma, service } = await build();
    prisma.timetable_withdrawals.findFirst.mockResolvedValue({
      effective_at: new Date(Date.now() + 60_000),
      notice_message: null,
    });
    const stale = await service.current(ACTOR, TENANT, SCOPE, {
      cache_observed_at: new Date(Date.now() - 2 * 86_400_000).toISOString(),
    });
    expect(stale.freshness).toMatchObject({
      state: 'withdrawal_scheduled',
      cache_expired: true,
    });
    prisma.timetable_withdrawals.findFirst.mockResolvedValue({
      effective_at: new Date(Date.now() - 60_000),
      notice_message: null,
    });
    expect(
      await refusal(
        service.current(ACTOR, TENANT, SCOPE, {
          cache_observed_at: new Date(
            Date.now() - 2 * 86_400_000,
          ).toISOString(),
        }),
      ),
    ).toEqual(NONE);
    for (const [args] of prisma.timetable_versions.findFirst.mock.calls) {
      expect(args.where.state).toBe('published');
    }
  });
});
