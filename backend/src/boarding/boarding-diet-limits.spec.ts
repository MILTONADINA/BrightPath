import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { IDENTITY_RELATIONSHIPS_FLAG_ENV } from '../identity/learner-relationship-live-set.helper';
import {
  declareDietLimit,
  listDietLimits,
  withdrawDietLimit,
} from './boarding-diet-limit.helper';
import { dietLimitLearnersPage } from './boarding-diet-learners.helper';
import { ownDietScreen } from '../ux-journeys/record-screen-publication.helper';
import { dietLimitReplayView } from './boarding-diet-limit-replay.helper';
import {
  dietDb,
  type DietDb,
  FATHER,
  LEARNER,
  MOTHER,
  NO_CUSTODY,
  OTHER_SCHOOL,
  OTHER_TENANT_LEARNER,
  SCHOOL,
  SIBLING,
  SIBLING_GUARDIAN,
  STAFF,
  TENANT,
  UNKNOWN,
  WITHDRAWN_LEARNER,
} from './boarding-diet-limits.spec-helper';

const intent = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const declare = (
  db: DietDb,
  actor = MOTHER,
  diet_limit = 'No pork',
  n = 1,
  learner_id = LEARNER,
) =>
  declareDietLimit(db.prisma, TENANT, actor, {
    intent_id: intent(n),
    learner_id,
    diet_limit,
  });

afterEach(() => {
  delete process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
});

describe('FR-014 DL-1 declare', () => {
  it('stores a current guardian declaration at the learner school with a redacted audit fact', async () => {
    const db = dietDb();
    const view = await declare(db);

    expect(view).toEqual({
      id: db.limits[0].id,
      learner_id: LEARNER,
      diet_limit: 'No pork',
      declared_at: db.limits[0].created_at,
      withdrawn_at: null,
      declared_by_me: true,
    });
    expect(db.limits).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: LEARNER,
        guardian_id: MOTHER.replace(/^4/, '5'),
        declared_by: MOTHER,
      }),
    ]);
    expect(db.audits).toEqual([
      {
        tenant_id: TENANT,
        user_id: MOTHER,
        action: 'boarding.diet_limit.declare',
        resource_type: 'boarding_diet_limit',
        resource_id: db.limits[0].id,
        changes: { student_id: LEARNER, organization_id: SCHOOL },
        status: 'success',
      },
    ]);
  });

  it.each([
    ['a principal with no guardian link, whatever their role', STAFF, LEARNER],
    ['the guardian of another learner', SIBLING_GUARDIAN, LEARNER],
    ['a link recorded with no custody', NO_CUSTODY, LEARNER],
    ['a withdrawn learner', MOTHER, WITHDRAWN_LEARNER],
    ["another tenant's learner", MOTHER, OTHER_TENANT_LEARNER],
    ['an unknown learner', MOTHER, UNKNOWN],
  ])(
    'answers %s with the same not-found and writes nothing',
    async (_who, actor, learner) => {
      const db = dietDb();
      await expect(
        declare(db, actor, 'No pork', 1, learner),
      ).rejects.toStrictEqual(new NotFoundException('Learner not found'));
      expect(db.limits).toEqual([]);
      expect(db.audits).toEqual([]);
    },
  );

  it('needs a live guardian relationship while identity.relationships is on', async () => {
    process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = 'on';
    const db = dietDb();
    await expect(declare(db)).rejects.toStrictEqual(
      new NotFoundException('Learner not found'),
    );
    db.relationships.push({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      learner_id: LEARNER,
      party_type: 'guardian',
      party_id: MOTHER.replace(/^4/, '5'),
      purpose: 'guardian',
      state: 'active',
      effective_from: new Date('2026-01-01T00:00:00Z'),
      effective_to: null,
    });
    await expect(declare(db)).resolves.toMatchObject({ diet_limit: 'No pork' });
  });
});

describe('FR-014 DL-2 replay and bounds', () => {
  it('returns the same declaration for a replayed intent, once', async () => {
    const db = dietDb();
    const first = await declare(db);
    await expect(declare(db)).resolves.toEqual(first);
    expect(db.limits).toHaveLength(1);
    expect(db.audits).toHaveLength(1);
  });

  it.each([
    ['another text', 'Halal', LEARNER],
    ['another learner', 'No pork', SIBLING],
  ])('refuses an intent reused for %s', async (_what, text, learner) => {
    const db = dietDb();
    db.links.push({
      ...db.links[0],
      student_id: SIBLING,
    });
    await declare(db);
    await expect(declare(db, MOTHER, text, 1, learner)).rejects.toMatchObject({
      response: { code: 'INTENT_CONFLICT' },
      status: new ConflictException().getStatus(),
    });
    expect(db.limits).toHaveLength(1);
  });

  it('returns the current declaration for the same limit in another letter case', async () => {
    const db = dietDb();
    const first = await declare(db);
    await expect(declare(db, MOTHER, 'NO PORK', 2)).resolves.toEqual(first);
    expect(db.limits).toHaveLength(1);
  });

  it('refuses an eleventh current limit from one guardian for one learner', async () => {
    const db = dietDb();
    for (let n = 1; n <= 10; n += 1) {
      await declare(db, MOTHER, `Limit ${n}`, n);
    }
    await expect(declare(db, MOTHER, 'Limit 11', 11)).rejects.toThrow(
      UnprocessableEntityException,
    );
    await expect(declare(db, FATHER, 'Limit 11', 12)).resolves.toMatchObject({
      diet_limit: 'Limit 11',
    });
    expect(db.limits).toHaveLength(11);
  });
});

describe('FR-014 DL-3 withdraw', () => {
  const withdraw = (db: DietDb, actor = MOTHER, id?: string, n = 90) =>
    withdrawDietLimit(
      db.prisma,
      TENANT,
      actor,
      id ?? (db.limits[0].id as string),
      intent(n),
    );

  it('refuses a withdrawal intent already used for another declaration', async () => {
    const db = dietDb();
    await declare(db, MOTHER, 'No pork', 1);
    await declare(db, MOTHER, 'Halal', 2);
    await withdraw(db);

    await expect(
      withdraw(db, MOTHER, db.limits[1].id as string),
    ).rejects.toMatchObject({ response: { code: 'INTENT_CONFLICT' } });
    expect(db.limits[1].withdrawn_at).toBeNull();
    await expect(
      withdraw(db, MOTHER, db.limits[1].id as string, 91),
    ).resolves.toMatchObject({ diet_limit: 'Halal' });
  });

  it('keeps the row, records who and when, and repeats without a second audit fact', async () => {
    const db = dietDb();
    await declare(db);
    const first = await withdraw(db);

    expect(first.withdrawn_at).toBeInstanceOf(Date);
    expect(db.limits).toEqual([
      expect.objectContaining({
        withdrawn_by: MOTHER,
        withdraw_intent_id: intent(90),
      }),
    ]);
    await expect(withdraw(db)).resolves.toEqual(first);
    expect(db.audits.map((fact) => fact.action)).toEqual([
      'boarding.diet_limit.declare',
      'boarding.diet_limit.withdraw',
    ]);
  });

  it('refuses another current guardian while the declarer is still a guardian', async () => {
    const db = dietDb();
    await declare(db);
    await expect(withdraw(db, FATHER)).rejects.toThrow(ForbiddenException);
    expect(db.limits[0].withdrawn_at).toBeNull();
  });

  it('lets another current guardian withdraw once the declarer is no longer one', async () => {
    const db = dietDb();
    await declare(db);
    db.links.splice(0, 1);

    expect(db.limits[0].withdrawn_at).toBeNull();
    await expect(withdraw(db, FATHER)).resolves.toMatchObject({
      declared_by_me: false,
    });
    expect(db.limits[0].withdrawn_by).toBe(FATHER);
  });

  it.each([
    ['a principal with no guardian link', STAFF],
    ['the guardian of another learner', SIBLING_GUARDIAN],
    ['a link recorded with no custody', NO_CUSTODY],
  ])('answers %s as if the declaration did not exist', async (_who, actor) => {
    const db = dietDb();
    await declare(db);
    await expect(withdraw(db, actor)).rejects.toStrictEqual(
      new NotFoundException('Diet limit not found'),
    );
    expect(db.limits[0].withdrawn_at).toBeNull();
  });

  it('answers an unknown id and a former school declaration the same way', async () => {
    const db = dietDb();
    await declare(db);
    await expect(withdraw(db, MOTHER, UNKNOWN)).rejects.toStrictEqual(
      new NotFoundException('Diet limit not found'),
    );
    db.limits[0].organization_id = OTHER_SCHOOL;
    await expect(withdraw(db)).rejects.toStrictEqual(
      new NotFoundException('Diet limit not found'),
    );
  });
});

describe('FR-014 DL-4 guardian read', () => {
  const list = (db: DietDb, actor: string, limit?: number, after?: string) =>
    listDietLimits(db.prisma, TENANT, actor, {
      learner_id: LEARNER,
      limit,
      after,
    });

  it("pages the learner's current-school declarations without principal ids", async () => {
    const db = dietDb();
    await declare(db, MOTHER, 'No pork', 1);
    await declare(db, FATHER, 'Halal', 2);
    await declare(db, MOTHER, 'Vegetarian', 3);
    db.limits[2].organization_id = OTHER_SCHOOL;

    const first = await list(db, MOTHER, 1);
    expect(first.pagination).toBe('LIVE_KEYSET');
    expect(first.items).toEqual([
      {
        id: db.limits[1].id,
        learner_id: LEARNER,
        diet_limit: 'Halal',
        declared_at: db.limits[1].created_at,
        withdrawn_at: null,
        declared_by_me: false,
      },
    ]);
    expect(first.total).toBe(2);
    const second = await list(db, MOTHER, 1, first.next_cursor as string);
    expect(second.items.map((row) => row.diet_limit)).toEqual(['No pork']);
    expect(second.next_cursor).toBeNull();
  });

  it('refuses anyone who is not a current guardian', async () => {
    const db = dietDb();
    await declare(db);
    await expect(list(db, STAFF)).rejects.toStrictEqual(
      new NotFoundException('Learner not found'),
    );
  });
});

describe('FR-014 the writing transaction decides', () => {
  it('reads the guardian link again after the learner lock on a withdrawal', async () => {
    const db = dietDb();
    const view = await declare(db);
    // The link is removed while the request waits for the learner row.
    const prisma = db.prisma as unknown as {
      $queryRaw: () => Promise<unknown>;
    };
    prisma.$queryRaw = () => {
      db.links.splice(0);
      return Promise.resolve([{ id: LEARNER }]);
    };

    await expect(
      withdrawDietLimit(db.prisma, TENANT, MOTHER, view.id, intent(2)),
    ).rejects.toThrow(NotFoundException);
    expect(db.limits[0].withdrawn_at).toBeNull();
  });

  it.each([
    ['a stranger declaring', (db: DietDb) => declare(db, STAFF)],
    [
      'a stranger withdrawing',
      (db: DietDb) =>
        withdrawDietLimit(db.prisma, TENANT, STAFF, UNKNOWN, intent(3)),
    ],
    [
      'an intent reused for other content',
      async (db: DietDb) => {
        await declare(db);
        return declare(db, MOTHER, 'No nuts');
      },
    ],
  ])('marks %s as a refusal before any effect', async (_name, act) => {
    await expect(act(dietDb())).rejects.toMatchObject({
      provenNoEffect: true,
    });
  });
});

describe('FR-014 a stored answer and the learner picker pass the guardian link', () => {
  const request = { user: { sub: MOTHER } } as never;

  it('answers a repeat only while the guardian link is current', async () => {
    const db = dietDb();
    const view = await declare(db);
    await expect(
      dietLimitReplayView(db.prisma, TENANT, view, request),
    ).resolves.toEqual(view);
    const envelope = { success: true, data: view };
    await expect(
      dietLimitReplayView(db.prisma, TENANT, envelope, request),
    ).resolves.toEqual(envelope);
    db.links.splice(0);
    await expect(
      dietLimitReplayView(db.prisma, TENANT, view, request),
    ).rejects.toThrow(NotFoundException);
  });

  it('lists only learners the declare route would accept', async () => {
    const db = dietDb();
    const findMany = jest.fn(() =>
      Promise.resolve([
        { id: LEARNER, first_name: 'Ada', last_name: 'One' },
        { id: SIBLING, first_name: 'Not', last_name: 'Mine' },
      ]),
    );
    Object.assign(db.prisma.students, { findMany });
    const page = await dietLimitLearnersPage(db.prisma, TENANT, MOTHER, {});
    expect(page.data).toEqual([{ id: LEARNER, name: 'Ada One' }]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 26 }),
    );
  });
});

describe('FR-014 the menu entry of the diet limits (J090)', () => {
  const ID = 'boarding.diet_limit.list';

  it('is published to a current guardian of a learner at the acting school only', async () => {
    const db = dietDb();
    // The picker's one query: learners of the asked school.
    Object.assign(db.prisma.students, {
      findMany: ({ where }: { where: { organization_id?: string } }) =>
        Promise.resolve(
          where.organization_id === SCHOOL
            ? [{ id: LEARNER, first_name: 'Ada', last_name: 'One' }]
            : [],
        ),
    });
    const screen = (actor: string, school = SCHOOL) =>
      ownDietScreen(db.prisma, TENANT, school, actor);
    await expect(screen(MOTHER)).resolves.toEqual([ID]);
    await expect(screen(STAFF)).resolves.toEqual([]);
    await expect(screen(NO_CUSTODY)).resolves.toEqual([]);
    await expect(screen(MOTHER, OTHER_SCHOOL)).resolves.toEqual([]);
  });
});
