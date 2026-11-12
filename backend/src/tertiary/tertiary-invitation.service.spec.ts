import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ROLES_KEY } from '../auth/roles.decorator';
import { rolesForTertiaryCapability } from '../common/capabilities/tertiary-admission-progression.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { TertiaryInviteAlumniDto } from './dto/tertiary-graduation.dto';
import { tertiaryClock } from './tertiary-db.helper';
import { invitationDispatchAllowed } from './tertiary-graduation-rules.helper';
import { TertiaryInvitationCloseService } from './tertiary-invitation-close.service';
import { TertiaryInvitationController } from './tertiary-invitation.controller';
import { TertiaryInvitationDispatchService } from './tertiary-invitation-dispatch.service';
import { TertiaryInvitationService } from './tertiary-invitation.service';
import {
  UnconfiguredInvitationDispatcher,
  type TertiaryInvitationDispatcher,
  type TertiaryInvitationMessage,
} from './tertiary-ports';
import {
  ACTOR,
  FOREIGN_SCHOOL,
  SCHOOL,
  SIBLING_SCHOOL,
  TENANT,
  actorFor,
  makeWorld,
} from './tertiary.spec-helper';

/**
 * FR-013 / US-84.10 - BP-BLUEPRINT-0555-ALUMNI-INVITE-001 behaviour test
 * (acceptance BP-BLUEPRINT-0555-ALUMNI-INVITE-AC-001): an alumni invitation is
 * offered only under the approved purpose, recipient and channel; it publishes
 * no profile and changes no academic truth; a withdrawal before the queued
 * dispatch denies the dispatch; ignoring, expiry and decline create no
 * directory, mentorship or fundraising grant; every write replays by intent and
 * every query is predicated on tenant AND school.
 */

const NOW = new Date('2026-06-15T10:00:00Z');
const code = (c: ErrorCode) => ({ response: { code: c } });
const DAY = 86_400_000;
/** Tables an invitation lifecycle may ever write. Anything else is a grant or a side effect. */
const INVITATION_TABLES = new Set(['tertiary_alumni_invitations']);

class FakeDispatcher implements TertiaryInvitationDispatcher {
  sent: TertiaryInvitationMessage[] = [];
  fail = false;
  async send(message: TertiaryInvitationMessage) {
    if (this.fail) throw new Error('provider unavailable');
    this.sent.push(message);
  }
}

function setup() {
  const w = makeWorld();
  w.seedPolicies(['award', 'alumni_invitation']);
  const classification = w.db.seed('tertiary_award_classifications', {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    learner_ref: 'learner-1',
    award_ref: 'BSC-1',
    policy_version_id: 'p',
    scale_version: 'scale-v3',
    rounding_version: 'round-v2',
    repeat_treatment: 'latest',
    final_score: '70.0',
    class_code: 'MERIT',
    provenance: [],
    computed_by: ACTOR,
    intent_id: 'intent-class-1',
  });
  const award = w.db.seed('tertiary_awards', {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    classification_id: classification.id,
    learner_ref: 'learner-1',
    award_ref: 'BSC-1',
    audience: 'class-2026',
    version_no: 1,
    awarded_on: new Date('2026-06-10T00:00:00Z'),
    awarded_at: new Date('2026-06-10T08:00:00Z'),
    supersedes_id: null,
    recorded_by: ACTOR,
    intent_id: 'intent-award-1',
  }) as { id: string };
  const args = [w.prisma, w.audit as never] as const;
  const dispatcher = new FakeDispatcher();
  const invitations = new TertiaryInvitationService(...args);
  const closes = new TertiaryInvitationCloseService(...args);
  const dispatches = new TertiaryInvitationDispatchService(...args, dispatcher);
  const invite = (over: Record<string, unknown> = {}, who = w.actor) =>
    invitations.invite(who, {
      organization_id: SCHOOL,
      award_id: award.id,
      purpose: 'networking',
      recipient_kind: 'graduate',
      recipient_ref: 'graduate-ref-1',
      channel: 'email',
      intent_id: 'intent-invite-1',
      ...over,
    } as never);
  const action = (n: string, school = SCHOOL) => ({
    organization_id: school,
    intent_id: `intent-action-${n}`,
  });
  const dispatch = (id: string, who = w.actor, school = SCHOOL) =>
    dispatches.dispatch(who, id, action('dispatch', school));
  const withdraw = (id: string, who = w.actor, school = SCHOOL) =>
    closes.close(who, id, action('withdraw', school), 'WITHDRAWN');
  const decline = (id: string, who = w.actor, school = SCHOOL) =>
    closes.close(who, id, action('decline', school), 'DECLINED');
  /** Every table that holds rows, minus what the world seeded before the test. */
  const seeded = new Set(
    [...w.db.tables.entries()]
      .filter(([, rows]) => rows.length > 0)
      .map(([name]) => name),
  );
  const writtenTables = () =>
    [...w.db.tables.entries()]
      .filter(([name, rows]) => rows.length > 0 && !seeded.has(name))
      .map(([name]) => name);
  return {
    w,
    award,
    classification,
    dispatcher,
    invitations,
    closes,
    dispatches,
    invite,
    dispatch,
    withdraw,
    decline,
    writtenTables,
  };
}

type Setup = ReturnType<typeof setup>;

const stored = (s: Setup) => s.w.db.rows('tertiary_alumni_invitations');

const academicSnapshot = (s: Setup) =>
  JSON.stringify([
    s.w.db.rows('tertiary_awards'),
    s.w.db.rows('tertiary_award_classifications'),
  ]);

describe('FR-013 / US-84.10 BP-BLUEPRINT-0555-ALUMNI-INVITE-001: bounded alumni invitation, withdrawable before dispatch', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it('FR-013: an invitation is queued only under the approved purpose, recipient kind and channel, bounded by the policy validity', async () => {
    const s = setup();
    const queued = await s.invite();
    expect(queued).toMatchObject({
      award_id: s.award.id,
      purpose: 'networking',
      channel: 'email',
      state: 'QUEUED',
      replayed: false,
    });
    // alumni_invitation policy invitation_validity_days = 21: the invitation is bounded.
    expect(queued.expires_at).toBe(
      new Date(NOW.getTime() + 21 * DAY).toISOString(),
    );
    const row = stored(s)[0];
    expect(row).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      recipient_kind: 'graduate',
      recipient_ref: 'graduate-ref-1',
      created_by: ACTOR,
    });
    const policy = s.w.db
      .rows('tertiary_policy_versions')
      .find((p) => p.policy_kind === 'alumni_invitation');
    expect(row.policy_version_id).toBe(policy?.id);
    // Queued, not sent: queuing alone calls no provider.
    expect(s.dispatcher.sent).toHaveLength(0);
    // The official record carries its audit fact inside the same transaction.
    expect(
      s.w.db.auditCalls.some(
        (c) =>
          c.params.resourceType === 'tertiary_alumni_invitation' &&
          c.params.resourceId === row.id &&
          c.opts?.tx !== undefined,
      ),
    ).toBe(true);
  });

  it.each([
    ['purpose', { purpose: 'fundraising' }],
    ['channel', { channel: 'sms' }],
    ['recipient', { recipient_kind: 'parent' }],
  ])(
    'FR-013: a %s outside the authorised alumni policy is refused, audited by code and writes nothing',
    async (field, over) => {
      const s = setup();
      await expect(s.invite(over)).rejects.toMatchObject({
        response: {
          code: ErrorCode.TERTIARY_NOT_AUTHORISED,
          details: { policy: 'alumni_invitation', field },
        },
      });
      expect(stored(s)).toHaveLength(0);
      expect(JSON.stringify(s.w.db.auditCalls)).toContain(
        `tertiary_alumni_invitation_refusal:${field}_not_permitted`,
      );
      expect(s.dispatcher.sent).toHaveLength(0);
    },
  );

  it('FR-013: without an approved alumni purpose policy no invitation is offered and the refusal names the policy', async () => {
    const s = setup();
    s.w.db
      .rows('tertiary_policy_versions')
      .find((p) => p.policy_kind === 'alumni_invitation')!.status =
      'superseded';
    await expect(s.invite()).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'alumni_invitation', transition: 'alumni.invite' },
      },
    });
    expect(stored(s)).toHaveLength(0);
    expect(JSON.stringify(s.w.db.auditCalls)).toContain(
      'missing:alumni_invitation',
    );
  });

  it('US-84.10: inviting and dispatching publish no profile and leave academic truth unchanged', async () => {
    const s = setup();
    const before = academicSnapshot(s);
    const queued = await s.invite();
    await s.dispatch(queued.id);
    expect(academicSnapshot(s)).toBe(before);
    // Only the invitation record is written: no profile, directory or other state.
    expect(s.writtenTables()).toEqual(['tertiary_alumni_invitations']);
    // The provider receives opaque references only - no learner profile, award or grade.
    expect(s.dispatcher.sent).toEqual([
      {
        invitation_id: queued.id,
        channel: 'email',
        purpose: 'networking',
        recipient_kind: 'graduate',
        recipient_ref: 'graduate-ref-1',
      },
    ]);
    const message = JSON.stringify(s.dispatcher.sent);
    expect(message).not.toContain('learner-1');
    expect(message).not.toContain('MERIT');
    expect(message).not.toContain('BSC-1');
    // The response view carries no recipient reference either.
    expect(queued).not.toHaveProperty('recipient_ref');
  });

  it('US-84.10: the contract cannot ask an invitation to publish a profile or grant access', async () => {
    const dto = plainToInstance(TertiaryInviteAlumniDto, {
      organization_id: SCHOOL,
      award_id: '99999999-9999-4999-8999-999999999999',
      purpose: 'networking',
      recipient_kind: 'graduate',
      recipient_ref: 'graduate-ref-1',
      channel: 'email',
      intent_id: 'intent-x',
      publish_profile: true,
      directory_grant: true,
      class_code: 'FIRST',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual([
      'class_code',
      'directory_grant',
      'publish_profile',
    ]);
  });

  it('FR-013: the invitation services touch no table but the invitation, its award and its policy (static guard)', () => {
    const { readFileSync } =
      jest.requireActual<typeof import('node:fs')>('node:fs');
    const allowed = new Set([
      '$transaction',
      'tertiary_alumni_invitations',
      'tertiary_awards',
    ]);
    for (const file of [
      'tertiary-invitation.service.ts',
      'tertiary-invitation-dispatch.service.ts',
      'tertiary-invitation-close.service.ts',
    ]) {
      const source = readFileSync(`${__dirname}/${file}`, 'utf8');
      const delegates = [
        ...source.matchAll(/\b(?:this\.prisma|tx)\.(\$?\w+)/g),
      ].map((m) => m[1]);
      expect(delegates.length).toBeGreaterThan(0);
      for (const delegate of delegates) expect(allowed).toContain(delegate);
    }
  });

  it('US-84.10: a withdrawal before the queued dispatch denies the dispatch, sends nothing and replays', async () => {
    const s = setup();
    const queued = await s.invite();
    expect(await s.withdraw(queued.id)).toMatchObject({
      state: 'WITHDRAWN',
      replayed: false,
    });
    expect(await s.withdraw(queued.id)).toMatchObject({
      state: 'WITHDRAWN',
      replayed: true,
    });
    await expect(s.dispatch(queued.id)).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_INVITATION_WITHDRAWN),
    );
    expect(s.dispatcher.sent).toHaveLength(0);
    expect(stored(s)[0].state).toBe('WITHDRAWN');
    expect(JSON.stringify(s.w.db.auditCalls)).toContain(
      'tertiary_alumni_invitation_dispatch_refusal:withdrawn',
    );
    expect(
      s.w.db.auditCalls.some(
        (c) =>
          c.params.resourceType === 'tertiary_alumni_invitation_withdrawn' &&
          c.opts?.tx !== undefined,
      ),
    ).toBe(true);
  });

  it('FR-013: a withdrawal that lands between the dispatch read and its claim still wins', async () => {
    const s = setup();
    const queued = await s.invite();
    let raced = false;
    const base = s.w.prisma as unknown as Record<string, unknown>;
    // A client whose first invitation claim is preceded by a committed withdrawal.
    const racing = new Proxy(base, {
      get: (target, name: string) => {
        const value = target[name];
        if (name !== 'tertiary_alumni_invitations') return value;
        const delegate = value as Record<
          string,
          (args: unknown) => Promise<unknown>
        >;
        return {
          ...delegate,
          updateMany: async (args: unknown) => {
            if (!raced) {
              raced = true;
              stored(s)[0].state = 'WITHDRAWN';
            }
            return delegate.updateMany(args);
          },
        };
      },
    });
    const service = new TertiaryInvitationDispatchService(
      racing as never,
      s.w.audit as never,
      s.dispatcher,
    );
    await expect(
      service.dispatch(s.w.actor, queued.id, {
        organization_id: SCHOOL,
        intent_id: 'intent-race',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_INVITATION_WITHDRAWN));
    expect(s.dispatcher.sent).toHaveLength(0);
    expect(stored(s)[0].state).toBe('WITHDRAWN');
  });

  it('FR-013: once dispatched the invitation can no longer be withdrawn, and the pure rule re-decides at dispatch time', async () => {
    const s = setup();
    const queued = await s.invite();
    await s.dispatch(queued.id);
    await expect(s.withdraw(queued.id)).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_STATE_CONFLICT),
    );
    const expires = new Date(NOW.getTime() + DAY);
    expect(
      invitationDispatchAllowed({ state: 'QUEUED', expires_at: expires }, NOW),
    ).toEqual({ ok: true });
    expect(
      invitationDispatchAllowed(
        { state: 'WITHDRAWN', expires_at: expires },
        NOW,
      ),
    ).toEqual({ ok: false, code: 'withdrawn' });
    expect(
      invitationDispatchAllowed(
        { state: 'DISPATCHED', expires_at: expires },
        NOW,
      ),
    ).toEqual({ ok: false, code: 'already_dispatched' });
    expect(
      invitationDispatchAllowed(
        { state: 'DECLINED', expires_at: expires },
        NOW,
      ),
    ).toEqual({ ok: false, code: 'closed' });
    // The expiry instant itself is already expired (half-open validity).
    expect(
      invitationDispatchAllowed(
        { state: 'QUEUED', expires_at: expires },
        expires,
      ),
    ).toEqual({ ok: false, code: 'expired' });
  });

  it('US-84.10: an expired invitation is never sent, is recorded as expired and creates no grant', async () => {
    const s = setup();
    const before = academicSnapshot(s);
    const queued = await s.invite();
    jest
      .spyOn(tertiaryClock, 'now')
      .mockReturnValue(new Date(NOW.getTime() + 21 * DAY));
    await expect(s.dispatch(queued.id)).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_STATE_CONFLICT),
    );
    expect(stored(s)[0].state).toBe('EXPIRED');
    expect(s.dispatcher.sent).toHaveLength(0);
    expect(s.writtenTables()).toEqual(['tertiary_alumni_invitations']);
    expect(academicSnapshot(s)).toBe(before);
  });

  it('US-84.10: a declined invitation creates no directory, mentorship or fundraising grant and is never sent afterwards', async () => {
    const s = setup();
    const before = academicSnapshot(s);
    const queued = await s.invite();
    expect(await s.decline(queued.id)).toMatchObject({
      state: 'DECLINED',
      replayed: false,
    });
    expect((await s.decline(queued.id)).replayed).toBe(true);
    await expect(s.dispatch(queued.id)).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_STATE_CONFLICT),
    );
    expect(s.dispatcher.sent).toHaveLength(0);
    // A dispatched invitation may be declined too; still nothing else is created.
    const second = await s.invite({ intent_id: 'intent-invite-2' });
    await s.dispatch(second.id);
    expect((await s.decline(second.id)).state).toBe('DECLINED');
    for (const table of s.writtenTables())
      expect(INVITATION_TABLES).toContain(table);
    expect(academicSnapshot(s)).toBe(before);
    expect(JSON.stringify(s.w.db.auditCalls)).not.toMatch(
      /directory|mentorship|fundraising/,
    );
  });

  it('US-84.10: an ignored invitation stays dispatched and creates no grant or further state', async () => {
    const s = setup();
    const queued = await s.invite();
    await s.dispatch(queued.id);
    // Long after delivery, with no response, nothing has been derived from it.
    jest
      .spyOn(tertiaryClock, 'now')
      .mockReturnValue(new Date(NOW.getTime() + 90 * DAY));
    expect(await s.dispatch(queued.id)).toMatchObject({
      state: 'DISPATCHED',
      replayed: true,
    });
    expect(stored(s)).toHaveLength(1);
    expect(stored(s)[0].state).toBe('DISPATCHED');
    expect(s.writtenTables()).toEqual(['tertiary_alumni_invitations']);
    expect(s.dispatcher.sent).toHaveLength(1);
  });

  it('FR-013: queuing replays by intent and refuses a different request on the same intent', async () => {
    const s = setup();
    const first = await s.invite();
    expect(await s.invite()).toMatchObject({ id: first.id, replayed: true });
    await expect(s.invite({ channel: 'post' })).rejects.toMatchObject(
      code(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST),
    );
    await expect(
      s.invite({ recipient_ref: 'graduate-ref-2' }),
    ).rejects.toMatchObject(
      code(ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST),
    );
    expect(stored(s)).toHaveLength(1);
  });

  it('FR-013: concurrent and replayed dispatches send exactly once', async () => {
    const s = setup();
    const queued = await s.invite();
    const results = await Promise.all(
      Array.from({ length: 10 }, () => s.dispatch(queued.id)),
    );
    expect(s.dispatcher.sent).toHaveLength(1);
    expect(results.filter((r) => !r.replayed)).toHaveLength(1);
    for (const r of results) expect(r).toMatchObject({ state: 'DISPATCHED' });
    expect(await s.dispatch(queued.id)).toMatchObject({ replayed: true });
    expect(s.dispatcher.sent).toHaveLength(1);
    expect(
      s.w.db.auditCalls.filter(
        (c) =>
          c.params.resourceType === 'tertiary_alumni_invitation_dispatched',
      ),
    ).toHaveLength(1);
  });

  it('FR-013: a provider failure releases the claim so the invitation stays queued and withdrawable', async () => {
    const s = setup();
    const queued = await s.invite();
    s.dispatcher.fail = true;
    await expect(s.dispatch(queued.id)).rejects.toThrow('provider unavailable');
    expect(stored(s)[0].state).toBe('QUEUED');
    expect(await s.withdraw(queued.id)).toMatchObject({ state: 'WITHDRAWN' });
    s.dispatcher.fail = false;
    await expect(s.dispatch(queued.id)).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_INVITATION_WITHDRAWN),
    );
    expect(s.dispatcher.sent).toHaveLength(0);
  });

  it('FR-013: with no approved channel adapter nothing is sent and the invitation stays queued', async () => {
    const s = setup();
    const queued = await s.invite();
    const unconfigured = new TertiaryInvitationDispatchService(
      s.w.prisma,
      s.w.audit as never,
      new UnconfiguredInvitationDispatcher(),
    );
    await expect(
      unconfigured.dispatch(s.w.actor, queued.id, {
        organization_id: SCHOOL,
        intent_id: 'intent-u',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_PROVIDER_UNCONFIGURED));
    expect(stored(s)[0].state).toBe('QUEUED');
  });

  it('FR-013: every read and write is predicated on tenant and school - another school or tenant is opaque', async () => {
    const s = setup();
    const queued = await s.invite();
    // An actor whose scope does not cover the school cannot even resolve it.
    await expect(
      s.invite({ intent_id: 'intent-invite-s' }, actorFor([SIBLING_SCHOOL])),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    // A sibling-school actor addressing this school's invitation id finds nothing.
    const sibling = actorFor([SIBLING_SCHOOL]);
    await expect(
      s.dispatch(queued.id, sibling, SIBLING_SCHOOL),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    await expect(
      s.withdraw(queued.id, sibling, SIBLING_SCHOOL),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    await expect(
      s.decline(queued.id, sibling, SIBLING_SCHOOL),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    // The award must belong to the same school: a sibling actor cannot invite against it.
    s.w.db.seed('tertiary_policy_versions', {
      tenant_id: TENANT,
      organization_id: SIBLING_SCHOOL,
      policy_kind: 'alumni_invitation',
      version_no: 1,
      status: 'published',
      body: s.w.db
        .rows('tertiary_policy_versions')
        .find((p) => p.policy_kind === 'alumni_invitation')!.body,
      published_by: ACTOR,
      intent_id: 'intent-sibling-policy',
    });
    await expect(
      s.invite(
        { organization_id: SIBLING_SCHOOL, intent_id: 'intent-invite-sib' },
        sibling,
      ),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    // A school of another tenant is opaque even to a tenant-wide actor.
    await expect(
      s.invite(
        { organization_id: FOREIGN_SCHOOL, intent_id: 'intent-invite-f' },
        actorFor([], true),
      ),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_NOT_FOUND));
    expect(stored(s)).toHaveLength(1);
    expect(stored(s)[0].state).toBe('QUEUED');
    expect(s.dispatcher.sent).toHaveLength(0);
  });

  it('FR-013: every invitation route is bound to the separate alumni-invite grant; an unknown capability grants nothing', () => {
    const grant = rolesForTertiaryCapability('tertiary.alumni.invite');
    for (const method of [
      'invite',
      'withdraw',
      'decline',
      'dispatch',
    ] as const) {
      expect(
        Reflect.getMetadata(
          ROLES_KEY,
          TertiaryInvitationController.prototype[method],
        ),
      ).toEqual([...grant]);
    }
    expect(grant).not.toContain('student');
    expect(grant).not.toContain('parent');
    expect(rolesForTertiaryCapability('tertiary.alumni.directory')).toEqual([]);
  });
});
