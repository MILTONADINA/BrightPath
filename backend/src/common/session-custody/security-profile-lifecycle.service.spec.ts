import {
  GovernedFakeDb,
  refusalOf,
} from '../security-content/governed-fake-db.spec-helper';
import { REFUSING_PLATFORM_OPERATORS } from '../security-content/governed-record.helper';
import type { PlatformOperatorPort } from '../security-content/governed-record.helper';
import { SecurityProfileLifecycleService } from './security-profile-lifecycle.service';
import { SecurityProfileVersionService } from './security-profile-version.service';

const PROFILE = 'custody.test';
const intent = (n: number) =>
  `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const parameters = (
  overrides: Record<string, unknown> = {},
  features: string[] = ['mfa'],
) => ({
  entries: {
    'bff.session.idle_seconds': { min: 100, max: 200 },
    'auth.login.identifier_limit': { allowed: [3, 4] },
    ...overrides,
  },
  required_provider_features: features,
});
const content = (n: number, overrides: object = {}) => ({
  intent_id: intent(n),
  reason: 'rotation',
  profile_id: PROFILE,
  parameters: parameters(),
  evidence_max_age_seconds: 600,
  ...overrides,
});

const operators: PlatformOperatorPort = {
  mayDraft: (_family, person) => Promise.resolve(person === 'drafter'),
  mayApprove: (_family, person) =>
    Promise.resolve(['approver', 'drafter'].includes(person)),
};

function build(port: PlatformOperatorPort = operators) {
  const db = new GovernedFakeDb();
  const reader = new SecurityProfileVersionService(db.client);
  const service = new SecurityProfileLifecycleService(db.client, port, reader);
  const approve = (n: number, id: string, extra: object = {}) =>
    service.publish('approver', id, {
      intent_id: intent(n),
      reason: 'approved',
      ...extra,
    });
  const publish = async (n: number, overrides: object = {}) => {
    const draft = await service.draft('drafter', content(n, overrides));
    return approve(n + 500, draft.id);
  };
  // The first version adds every entry, which has nothing to be weaker than.
  return { db, service, reader, approve, publish };
}

describe('feature 33 FR-019 security profile version lifecycle', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
  });

  it('AC2 drafts, publishes and supersedes; the reader loads the bound version only', async () => {
    const { db, service, reader, publish } = build();
    expect((await publish(1)).version).toBe(1);
    await publish(2, { evidence_max_age_seconds: 300 });
    const rows = db.rows('security_profile_versions');
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({
      supersedes: rows[0].id,
      approved_by: 'approver',
    });
    // AC3: not the newest row, and never a draft.
    await service.draft(
      'drafter',
      content(3, { evidence_max_age_seconds: 100 }),
    );
    expect(
      await reader.loadBound({ profileId: PROFILE, version: 1 }),
    ).toMatchObject({ version: 1, evidenceMaxAgeSeconds: 600 });
    process.env.SECURITY_PROFILE_ID = PROFILE;
    process.env.SECURITY_PROFILE_VERSION = '1';
    expect(await service.inForce('approver')).toMatchObject({
      available: true,
      profile: { version: 1 },
    });
    delete process.env.SECURITY_PROFILE_VERSION;
    expect(await service.inForce('approver')).toEqual({
      available: false,
      profile: null,
    });
  });

  it('AC2 refuses the drafter as approver', async () => {
    const { db, service } = build();
    const draft = await service.draft('drafter', content(1));
    expect(
      await refusalOf(
        service.publish('drafter', draft.id, {
          intent_id: intent(2),
          reason: 'self',
        }),
      ),
    ).toMatchObject({ code: 'SECURITY.VERSION.SELF_APPROVAL', status: 403 });
    expect(db.rows('security_profile_versions')).toHaveLength(0);
  });

  it('AC2 refuses people no port names, for every operation', async () => {
    const closed = build(REFUSING_PLATFORM_OPERATORS);
    for (const work of [
      () => closed.service.draft('drafter', content(1)),
      () => closed.approve(2, intent(9)),
      () => closed.service.listDrafts('approver', PROFILE, {}),
      () => closed.service.listVersions('approver', PROFILE, {}),
      () => closed.service.inForce(undefined),
    ]) {
      expect(await refusalOf(work())).toMatchObject({
        code: 'SECURITY.VERSION.OPERATOR_REQUIRED',
        status: 403,
      });
    }
    expect(closed.db.calls).toEqual([]);
  });

  it('AC2 refuses a read when the operator port answers a string (F7)', async () => {
    const { service } = build({
      mayDraft: () => Promise.resolve(false),
      mayApprove: () => Promise.resolve(JSON.parse('"no"')),
    });
    expect(
      await refusalOf(service.listDrafts('approver', PROFILE, {})),
    ).toMatchObject({ code: 'SECURITY.VERSION.OPERATOR_REQUIRED' });
  });

  it.each([
    [
      'a widened range',
      {
        parameters: parameters({
          'bff.session.idle_seconds': { min: 100, max: 201 },
        }),
      },
      ['bff.session.idle_seconds'],
    ],
    [
      'an added allowed value',
      {
        parameters: parameters({
          'auth.login.identifier_limit': { allowed: [3, 4, 5] },
        }),
      },
      ['auth.login.identifier_limit'],
    ],
    [
      'a removed entry',
      {
        parameters: {
          entries: { 'auth.login.identifier_limit': { allowed: [3, 4] } },
          required_provider_features: ['mfa'],
        },
      },
      ['bff.session.idle_seconds'],
    ],
    [
      'an added entry',
      {
        parameters: parameters({
          'auth.login.global_limit_per_minute': { allowed: [1] },
        }),
      },
      ['auth.login.global_limit_per_minute'],
    ],
    [
      'a removed provider feature',
      { parameters: parameters({}, []) },
      ['provider_feature:mfa'],
    ],
    [
      'older evidence',
      { evidence_max_age_seconds: 601 },
      ['evidence_max_age_seconds'],
    ],
    [
      'a range that admits more than the set it replaces',
      {
        parameters: parameters({
          'auth.login.identifier_limit': { min: 3, max: 4 },
        }),
      },
      ['auth.login.identifier_limit'],
    ],
  ])(
    'refuses %s until the approver names it',
    async (_name, overrides, weakened) => {
      const { db, service, approve, publish } = build();
      await publish(1);
      const draft = await service.draft('drafter', content(2, overrides));
      expect(await refusalOf(approve(3, draft.id))).toEqual({
        code: 'SECURITY.VERSION.WEAKENING_UNACKNOWLEDGED',
        status: 409,
        details: { weakened_settings: weakened },
      });
      expect(db.rows('security_profile_versions')).toHaveLength(1);
      await expect(
        approve(4, draft.id, { acknowledged_weakenings: weakened }),
      ).resolves.toMatchObject({ version: 2, weakened_settings: weakened });
    },
  );

  it.each([
    [
      'a narrowed range',
      {
        parameters: parameters({
          'bff.session.idle_seconds': { min: 120, max: 180 },
        }),
      },
      ['bff.session.idle_seconds'],
    ],
    [
      'a set inside the range it replaces',
      {
        parameters: parameters({
          'bff.session.idle_seconds': { allowed: [150] },
        }),
      },
      ['bff.session.idle_seconds'],
    ],
    [
      'a single-value range inside the set',
      {
        parameters: parameters({
          'auth.login.identifier_limit': { min: 3, max: 3 },
        }),
      },
      ['auth.login.identifier_limit'],
    ],
  ])(
    'refuses %s until the approver names it (F4)',
    async (_name, overrides, weakened) => {
      const { db, service, approve, publish } = build();
      await publish(1);
      const draft = await service.draft('drafter', content(2, overrides));
      expect(await refusalOf(approve(3, draft.id))).toEqual({
        code: 'SECURITY.VERSION.WEAKENING_UNACKNOWLEDGED',
        status: 409,
        details: { weakened_settings: weakened },
      });
      expect(db.rows('security_profile_versions')).toHaveLength(1);
    },
  );

  it('refuses a version that forces the weakest approved values (F4)', async () => {
    const { db, service, approve, publish } = build();
    const ranges = (idle: number[], limit: number[], window: number[]) => ({
      parameters: {
        entries: {
          'bff.session.idle_seconds': { min: idle[0], max: idle[1] },
          'auth.login.identifier_limit': { min: limit[0], max: limit[1] },
          'auth.login.identifier_window_seconds': {
            min: window[0],
            max: window[1],
          },
        },
        required_provider_features: ['mfa'],
      },
    });
    await publish(1, ranges([300, 3600], [3, 10], [300, 3600]));
    const draft = await service.draft(
      'drafter',
      content(2, ranges([3600, 3600], [10, 10], [300, 300])),
    );
    expect(await refusalOf(approve(3, draft.id))).toMatchObject({
      code: 'SECURITY.VERSION.WEAKENING_UNACKNOWLEDGED',
      details: {
        weakened_settings: [
          'auth.login.identifier_limit',
          'auth.login.identifier_window_seconds',
          'bff.session.idle_seconds',
        ],
      },
    });
    expect(db.rows('security_profile_versions')).toHaveLength(1);
  });

  it.each([
    ['the same content', {}],
    [
      'the same admitted values written in another order',
      {
        parameters: parameters({
          'auth.login.identifier_limit': { allowed: [4, 3, 4] },
        }),
      },
    ],
    [
      'an added feature and fresher evidence',
      {
        parameters: parameters({}, ['mfa', 'passwords']),
        evidence_max_age_seconds: 60,
      },
    ],
  ])('publishes %s with no acknowledgement', async (_name, overrides) => {
    const { service, approve, publish } = build();
    await publish(1);
    const draft = await service.draft('drafter', content(2, overrides));
    await expect(approve(3, draft.id)).resolves.toMatchObject({
      weakened_settings: [],
    });
  });

  it.each([
    ['a version that does not exist, new profile id', '999', 'custody.other'],
    ['a version that does not exist, same profile id', '999', PROFILE],
    ['no usable version, new profile id', undefined, 'custody.other'],
  ])(
    'counts everything as weakened when the binding names %s (F6)',
    async (_name, version, profileId) => {
      const { db, service, approve, publish } = build();
      await publish(1, { evidence_max_age_seconds: 100 });
      process.env.SECURITY_PROFILE_ID = PROFILE;
      if (version) process.env.SECURITY_PROFILE_VERSION = version;
      else delete process.env.SECURITY_PROFILE_VERSION;
      const draft = await service.draft(
        'drafter',
        content(2, {
          profile_id: profileId,
          evidence_max_age_seconds: 100,
        }),
      );
      expect(await refusalOf(approve(3, draft.id))).toMatchObject({
        code: 'SECURITY.VERSION.WEAKENING_UNACKNOWLEDGED',
        details: {
          weakened_settings: [
            'auth.login.identifier_limit',
            'bff.session.idle_seconds',
            'evidence_max_age_seconds',
          ],
        },
      });
      expect(db.rows('security_profile_versions')).toHaveLength(1);
    },
  );

  it('refuses a lowered lower bound until the approver names it', async () => {
    const { db, service, approve, publish } = build();
    await publish(1);
    const draft = await service.draft(
      'drafter',
      content(2, {
        parameters: parameters({
          'bff.session.idle_seconds': { min: 50, max: 200 },
        }),
      }),
    );
    expect(await refusalOf(approve(3, draft.id))).toMatchObject({
      code: 'SECURITY.VERSION.WEAKENING_UNACKNOWLEDGED',
      details: { weakened_settings: ['bff.session.idle_seconds'] },
    });
    expect(db.rows('security_profile_versions')).toHaveLength(1);
  });

  it('compares against the version a deployment is bound to as well', async () => {
    const { service, approve, publish } = build();
    await publish(1, { evidence_max_age_seconds: 100 });
    const wide = await service.draft('drafter', content(2));
    await approve(3, wide.id, {
      acknowledged_weakenings: ['evidence_max_age_seconds'],
    });
    process.env.SECURITY_PROFILE_ID = PROFILE;
    process.env.SECURITY_PROFILE_VERSION = '1';
    const next = await service.draft('drafter', content(4));
    expect(await refusalOf(approve(5, next.id))).toMatchObject({
      details: { weakened_settings: ['evidence_max_age_seconds'] },
    });
  });

  it('compares the first version of a new profile id with the bound profile', async () => {
    const { service, approve, publish } = build();
    await publish(1, { evidence_max_age_seconds: 100 });
    process.env.SECURITY_PROFILE_ID = PROFILE;
    process.env.SECURITY_PROFILE_VERSION = '1';
    const other = await service.draft(
      'drafter',
      content(2, { profile_id: 'custody.other' }),
    );
    expect(await refusalOf(approve(3, other.id))).toMatchObject({
      code: 'SECURITY.VERSION.WEAKENING_UNACKNOWLEDGED',
      details: { weakened_settings: ['evidence_max_age_seconds'] },
    });
  });

  it('refuses a draft outside the closed parameter schema', async () => {
    const { db, service } = build();
    expect(
      await refusalOf(
        service.draft(
          'drafter',
          content(1, {
            parameters: parameters({ 'made.up': { allowed: [1] } }),
          }),
        ),
      ),
    ).toMatchObject({
      code: 'SECURITY.VERSION.INVALID',
      status: 422,
      details: { errors: ['unknown_parameter:made.up'] },
    });
    expect(db.rows('security_profile_version_drafts')).toHaveLength(0);
  });

  it('refuses to approve a stored draft that no longer parses', async () => {
    const { db, approve } = build();
    const stored = db.seed('security_profile_version_drafts', {
      profile_id: PROFILE,
      parameters: { entries: 'none' },
      evidence_max_age_seconds: 60,
      base_version: 0,
      drafted_by: 'drafter',
    });
    expect(await refusalOf(approve(2, stored.id as string))).toMatchObject({
      code: 'SECURITY.VERSION.INVALID',
    });
    expect(db.rows('security_profile_versions')).toHaveLength(0);
  });

  it('refuses stale, repeated and unknown publications; a replay applies once', async () => {
    const { db, service, approve } = build();
    const older = await service.draft('drafter', content(1));
    const newer = await service.draft('drafter', content(2));
    expect((await service.draft('drafter', content(2))).id).toBe(newer.id);
    const first = await approve(3, newer.id);
    expect(await approve(3, newer.id)).toEqual(first);
    expect(db.rows('security_profile_versions')).toHaveLength(1);
    for (const [n, id, code] of [
      [4, older.id, 'SECURITY.VERSION.STALE'],
      [5, newer.id, 'SECURITY.VERSION.ALREADY_PUBLISHED'],
      [6, intent(999), 'SECURITY.RECORD.NOT_FOUND'],
      [3, older.id, 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST'],
    ] as const) {
      expect(await refusalOf(approve(n, id))).toMatchObject({ code });
    }
    jest
      .spyOn(db.client as never as { $transaction(): never }, '$transaction')
      .mockImplementationOnce(() => {
        throw Object.assign(new Error('lost'), { code: 'P2002' });
      });
    expect(await refusalOf(approve(7, older.id))).toMatchObject({
      code: 'SECURITY.VERSION.STALE',
    });
  });

  // Where the next number is taken, a unique key also answers STALE. A draft
  // that is both stale and weaker shows the check that runs before any write.
  it('refuses a stale draft as stale before judging its strength (F2)', async () => {
    const { service, approve, publish } = build();
    await publish(1);
    const older = await service.draft(
      'drafter',
      content(2, { evidence_max_age_seconds: 900 }),
    );
    await publish(3, { evidence_max_age_seconds: 300 });
    expect(await refusalOf(approve(4, older.id))).toMatchObject({
      code: 'SECURITY.VERSION.STALE',
      status: 409,
    });
  });

  it('binds lists, cursors and version numbers to one profile id (F11)', async () => {
    const { db, service, publish } = build();
    await publish(1);
    await publish(2);
    const other = { profile_id: 'custody.other' };
    expect((await publish(3, other)).version).toBe(1);
    for (const [list, table] of [
      ['listDrafts', 'security_profile_version_drafts'],
      ['listVersions', 'security_profile_versions'],
    ] as const) {
      const theirs = await service[list]('drafter', 'custody.other', {});
      expect(theirs.data.map((row) => row.profile_id)).toEqual([
        'custody.other',
      ]);
      const mine = db.rows(table).find((row) => row.profile_id === PROFILE);
      expect(
        await refusalOf(
          service[list]('drafter', 'custody.other', {
            cursor: mine?.id as string,
          }),
        ),
      ).toMatchObject({ code: 'SECURITY.VERSION.INVALID' });
    }
  });

  it('paginates drafts and versions', async () => {
    const { service, publish } = build();
    for (const n of [1, 2, 3]) await publish(n);
    for (const list of ['listDrafts', 'listVersions'] as const) {
      const head = await service[list]('drafter', PROFILE, { limit: 2 });
      expect(head.has_more).toBe(true);
      const tail = await service[list]('drafter', PROFILE, {
        limit: 2,
        cursor: head.next_cursor ?? undefined,
      });
      expect(tail.data).toHaveLength(1);
      expect(
        await refusalOf(
          service[list]('drafter', PROFILE, { cursor: intent(999) }),
        ),
      ).toMatchObject({ code: 'SECURITY.VERSION.INVALID' });
    }
  });
});
