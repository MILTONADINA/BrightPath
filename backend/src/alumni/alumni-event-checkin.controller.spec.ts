import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  AlumniOecCapability,
  AlumniOecGrantResolver,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  DENY_ALL_ALUMNI_OEC_GRANTS,
  UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  feedbackVerdict,
  mediaPublishVerdict,
  permissionsFromParticipation,
  thanksComposeVerdict,
} from '../common/graph-alumni-onboarding-events-contribution-policy-helper';
import {
  ALUMNI_OEC_FLAG_KEY,
  AlumniOecReleaseGuard,
} from './alumni-oec-release.guard';
import {
  UNCONFIGURED_EVENT_OPS_PORTS,
  type AlumniEventOpsPorts,
} from './alumni-event-ops.ports';
import { AlumniEventOperationsController } from './alumni-event-operations.controller';
import { feature48EventOps } from './alumni-event-ops-feature48.spec-helper';

/**
 * FR-009 (BP-BLUEPRINT-0713-AC-001) and US-48.6 (all four scenarios) through
 * the controller: check-in, attendance and participation are separate
 * decisions, and none of them authorizes media, feedback or messaging.
 */

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const EVENT = '33333333-3333-4333-8333-333333333333';
const OTHER_EVENT = '44444444-4444-4444-8444-444444444444';
const PARTICIPANT = '55555555-5555-4555-8555-555555555555';
const OTHER_PARTICIPANT = '66666666-6666-4666-8666-666666666666';

const DISCLOSURE_MODELS =
  /consent|media|feedback|thanks|grant|message|notification|communication/i;

const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected a refusal');
};

type Row = Record<string, unknown>;
const matches = (row: Row, where: Row) =>
  Object.entries(where).every(([key, value]) => {
    if (value && typeof value === 'object' && 'in' in (value as Row))
      return (value as { in: unknown[] }).in.includes(row[key]);
    return (row[key] ?? null) === value;
  });

function makeHarness(grants: Record<string, AlumniOecCapability[]>) {
  const checkIns: Row[] = [];
  const decisions: Row[] = [];
  const touched = new Set<string>();
  const unique = (rows: Row[], data: Row, keys: string[][]) => {
    if (
      keys.some((key) =>
        rows.some((row) => key.every((k) => row[k] === data[k])),
      )
    ) {
      throw Object.assign(new Error('unique'), { code: 'P2002' });
    }
  };
  const models: Record<string, unknown> = {
    alumni_event_registrations: {
      findFirst: async ({ where }: { where: Row }) =>
        where.id === PARTICIPANT && where.event_id === EVENT
          ? { id: PARTICIPANT }
          : null,
    },
    alumni_event_ops_check_ins: {
      findFirst: async ({ where }: { where: Row }) =>
        checkIns.find((row) => matches(row, where)) ?? null,
      create: async ({ data }: { data: Row }) => {
        unique(checkIns, data, [['intent_id']]);
        const row = {
          id: `ci-${checkIns.length + 1}`,
          corrects_id: null,
          correction_reason: null,
          ...data,
        };
        checkIns.push(row);
        return row;
      },
    },
    alumni_event_ops_attendance_decisions: {
      findFirst: async ({ where }: { where: Row }) =>
        decisions
          .filter((row) => matches(row, where))
          .sort((a, b) => (b.version as number) - (a.version as number))[0] ??
        null,
      count: async ({ where }: { where: Row }) =>
        decisions.filter((row) => matches(row, where)).length,
      create: async ({ data }: { data: Row }) => {
        unique(decisions, data, [
          ['intent_id'],
          ['event_id', 'participant_id', 'version'],
        ]);
        const row = { id: `dec-${decisions.length + 1}`, ...data };
        decisions.push(row);
        return row;
      },
    },
  };
  const prisma: Record<string, unknown> = new Proxy(models, {
    get(target, prop: string | symbol) {
      if (typeof prop !== 'string' || prop === 'then') return undefined;
      if (prop === '$transaction')
        return async (fn: (tx: unknown) => unknown) => fn(prisma);
      touched.add(prop);
      return target[prop];
    },
  });
  const audit = { logAwait: jest.fn(async () => undefined) };
  const resolver: AlumniOecGrantResolver = {
    capabilitiesFor: async ({ userId }) => new Set(grants[userId] ?? []),
  };
  const ports: AlumniEventOpsPorts = {
    ...UNCONFIGURED_EVENT_OPS_PORTS,
    eventVersion: async (tenantId, organizationId, eventId, version) =>
      tenantId === T &&
      organizationId === ORG &&
      eventId === EVENT &&
      version === 3
        ? {
            id: 'ev-v3',
            version: 3,
            state: 'PUBLISHED',
            audienceRuleVersionId: 'arv',
            windowStart: null,
            windowEnd: null,
            capacity: 50,
            providerSessionRef: null,
          }
        : null,
  };
  const controller = feature48EventOps(prisma, audit, resolver, ports);
  return { controller, checkIns, decisions, touched, audit };
}

const req = (userId: string) =>
  ({
    user: { sub: userId, tenant_id: T },
    organizationScope: { tenantWide: false, organizationIds: [ORG] },
  }) as never;

const checkInBody = (over: Row = {}) =>
  ({
    intent_id: 'intent-ci-0001',
    organization_id: ORG,
    event_version: 3,
    participant_id: PARTICIPANT,
    occurred_at: '2026-11-12T08:59:00.000Z',
    ...over,
  }) as never;

const decisionBody = (over: Row = {}) =>
  ({
    intent_id: 'intent-dec-0001',
    organization_id: ORG,
    event_version: 3,
    participant_id: PARTICIPANT,
    check_in_id: 'ci-1',
    outcome: 'PRESENT',
    reason: 'Seen at registration desk',
    expected_version: 0,
    ...over,
  }) as never;

const GRANTS: Record<string, AlumniOecCapability[]> = {
  operator: ['alumni.event.operate'],
  decider: ['alumni.event.attendance'],
};

describe('OP-DEDUP-ALUMNI release wiring of the surviving feature 46 handlers', () => {
  it.each(['checkIn', 'decide'] as const)(
    'US-48.6 %s is flag-gated, guarded and answers disabled while alumni.eventops.enabled is off',
    (method) => {
      const handler = AlumniEventOperationsController.prototype[method];
      expect(Reflect.getMetadata(ALUMNI_OEC_FLAG_KEY, handler)).toBe(
        'alumni.eventops.enabled',
      );
      const guards = Reflect.getMetadata(GUARDS_METADATA, handler) as unknown[];
      expect(guards).toEqual(
        expect.arrayContaining([AlumniOecReleaseGuard, RolesGuard]),
      );
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual([
        UserRole.ADMIN,
        UserRole.PRINCIPAL,
      ]);
      const guard = new AlumniOecReleaseGuard(
        new Reflector(),
        UNSIGNED_PROFILE_ALUMNI_OEC_FLAGS,
      );
      const context = {
        getHandler: () => handler,
        getClass: () => AlumniEventOperationsController,
      } as never;
      expect(() => guard.canActivate(context)).toThrow();
    },
  );
});

describe('US-48.6 feature 48 event-operations helpers', () => {
  it('US-48.6 deny-by-default grants refuse every write and record nothing', async () => {
    const { checkIns, decisions } = makeHarness({});
    const denyAll = feature48EventOps(
      {
        alumni_event_ops_check_ins: {},
        alumni_event_ops_attendance_decisions: {},
      },
      { logAwait: jest.fn(async () => undefined) },
      DENY_ALL_ALUMNI_OEC_GRANTS,
      UNCONFIGURED_EVENT_OPS_PORTS,
    );
    expect(
      await codeOf(
        denyAll.checkIn({ id: EVENT }, checkInBody(), req('operator')),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(
      await codeOf(
        denyAll.decide({ id: EVENT }, decisionBody(), req('decider')),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(checkIns).toHaveLength(0);
    expect(decisions).toHaveLength(0);
  });

  it('US-48.6 a school outside the caller scope answers 404', async () => {
    const { controller } = makeHarness(GRANTS);
    const outside = {
      user: { sub: 'operator', tenant_id: T },
      organizationScope: { tenantWide: false, organizationIds: [] },
    } as never;
    expect(
      await codeOf(controller.checkIn({ id: EVENT }, checkInBody(), outside)),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });
});

describe('FR-009 participation is separate from every disclosure authority', () => {
  it('FR-009 US-48.6 attending while declining surveys and photos authorizes no media, feedback or messages', async () => {
    const { controller, touched, audit } = makeHarness(GRANTS);
    const ci = await controller.checkIn(
      { id: EVENT },
      checkInBody(),
      req('operator'),
    );
    const decision = await controller.decide(
      { id: EVENT },
      decisionBody({ check_in_id: ci.id }),
      req('decider'),
    );
    expect(ci.derived_permissions).toEqual(permissionsFromParticipation());
    expect(decision.derived_permissions).toEqual({
      media: false,
      feedback: false,
      messaging: false,
    });
    // No consent, media, feedback, thanks, grant or messaging table is touched.
    expect(
      [...touched].filter((model) => DISCLOSURE_MODELS.test(model)),
    ).toEqual([]);
    // Even an actor holding both event capabilities is no media publisher,
    // the attended participant without a feedback grant is excluded, and no
    // attendance fact makes a thank-you recipient eligible.
    const eventCaps = new Set<AlumniOecCapability>([
      'alumni.event.operate',
      'alumni.event.attendance',
    ]);
    expect(
      mediaPublishVerdict({
        actorCapabilities: eventCaps,
        actorIsDraftPublisher: true,
        draftAudience: 'ALUMNI',
        requestedAudience: 'ALUMNI',
        draftVersion: 1,
        requestedVersion: 1,
        subjectsWithoutCurrentConsent: 1,
      }),
    ).toMatchObject({ ok: false, code: ErrorCode.ALUMNI_CAPABILITY_MISSING });
    expect(
      feedbackVerdict({
        grant: null,
        eventId: EVENT,
        participantId: PARTICIPANT,
        alreadyResponded: false,
      }),
    ).toMatchObject({ ok: false, code: ErrorCode.ALUMNI_CONSENT_MISSING });
    expect(
      thanksComposeVerdict({
        authorCapabilities: eventCaps,
        recipientEligible: false,
      }),
    ).toMatchObject({ ok: false, code: ErrorCode.ALUMNI_CAPABILITY_MISSING });
    // Audits name the item, never the participant.
    expect(JSON.stringify(audit.logAwait.mock.calls)).not.toContain(
      PARTICIPANT,
    );
  });
});

describe('US-48.6 check-in, attendance and participation are separate decisions', () => {
  it('US-48.6 check-in evidence is idempotent, scoped and correctable', async () => {
    const { controller, checkIns, decisions } = makeHarness({
      ...GRANTS,
      revoked: [],
    });
    const first = await controller.checkIn(
      { id: EVENT },
      checkInBody(),
      req('operator'),
    );
    expect(
      (await controller.checkIn({ id: EVENT }, checkInBody(), req('operator')))
        .id,
    ).toBe(first.id);
    expect(
      await codeOf(
        controller.checkIn(
          { id: OTHER_EVENT },
          checkInBody({ intent_id: 'intent-ci-0002' }),
          req('operator'),
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        controller.checkIn(
          { id: EVENT },
          checkInBody({
            intent_id: 'intent-ci-0003',
            participant_id: OTHER_PARTICIPANT,
          }),
          req('operator'),
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        controller.checkIn(
          { id: EVENT },
          checkInBody({ intent_id: 'intent-ci-0004' }),
          req('revoked'),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(checkIns).toHaveLength(1);
    await controller.decide(
      { id: EVENT },
      decisionBody({ check_in_id: first.id }),
      req('decider'),
    );
    const corrected = await controller.correct(
      { id: EVENT, childId: first.id },
      {
        intent_id: 'intent-fix-0001',
        organization_id: ORG,
        occurred_at: '2026-11-12T09:10:00.000Z',
        reason: 'Wrong door scanner clock',
      },
      req('operator'),
    );
    expect(corrected).toMatchObject({
      corrects_id: first.id,
      reassessment_required: 1,
    });
    expect(corrected.derived_permissions).toEqual({
      media: false,
      feedback: false,
      messaging: false,
    });
    expect(decisions).toHaveLength(1);
  });

  it('US-48.6 attendance is decided from check-in evidence with retained history', async () => {
    const { controller, decisions } = makeHarness(GRANTS);
    const ci = await controller.checkIn(
      { id: EVENT },
      checkInBody(),
      req('operator'),
    );
    const present = await controller.decide(
      { id: EVENT },
      decisionBody({ check_in_id: ci.id }),
      req('decider'),
    );
    expect(present).toMatchObject({
      outcome: 'PRESENT',
      reason: 'Seen at registration desk',
      version: 1,
      event_version: 3,
    });
    const fix = await controller.correct(
      { id: EVENT, childId: ci.id },
      {
        intent_id: 'intent-fix-0002',
        organization_id: ORG,
        occurred_at: '2026-11-12T10:30:00.000Z',
        reason: 'Disputed arrival time',
      },
      req('operator'),
    );
    const reassessed = await controller.decide(
      { id: EVENT },
      decisionBody({
        intent_id: 'intent-dec-0002',
        check_in_id: fix.id,
        reason: 'Reassessed after correction',
        expected_version: 1,
      }),
      req('decider'),
    );
    expect(reassessed).toMatchObject({
      version: 2,
      supersedes_version: 1,
      check_in_id: fix.id,
    });
    expect(decisions.map((row) => row.version)).toEqual([1, 2]);
    // Wrong operator, event, version; registration alone.
    expect(
      await codeOf(
        controller.decide(
          { id: EVENT },
          decisionBody({
            intent_id: 'intent-dec-0003',
            check_in_id: fix.id,
            expected_version: 2,
          }),
          req('operator'),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(
      await codeOf(
        controller.decide(
          { id: OTHER_EVENT },
          decisionBody({
            intent_id: 'intent-dec-0004',
            check_in_id: fix.id,
            expected_version: 2,
          }),
          req('decider'),
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        controller.decide(
          { id: EVENT },
          decisionBody({
            intent_id: 'intent-dec-0005',
            check_in_id: fix.id,
            expected_version: 0,
          }),
          req('decider'),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(
      await codeOf(
        controller.decide(
          { id: EVENT },
          decisionBody({
            intent_id: 'intent-dec-0006',
            participant_id: OTHER_PARTICIPANT,
            check_in_id: fix.id,
            expected_version: 0,
          }),
          req('decider'),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_EVENT_EVIDENCE_REQUIRED);
    expect(decisions).toHaveLength(2);
  });

  it('US-48.6 check-in and corrected attendance opt nobody into feedback, media or messages', async () => {
    const { controller, checkIns, decisions, touched } = makeHarness(GRANTS);
    // Registration alone creates neither attended nor no-show state.
    expect(
      await codeOf(
        controller.decide(
          { id: EVENT },
          decisionBody({ outcome: 'ABSENT' }),
          req('decider'),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_EVENT_EVIDENCE_REQUIRED);
    expect(decisions).toHaveLength(0);
    const ci = await controller.checkIn(
      { id: EVENT },
      checkInBody(),
      req('operator'),
    );
    await controller.decide(
      { id: EVENT },
      decisionBody({ intent_id: 'intent-dec-0010', check_in_id: ci.id }),
      req('decider'),
    );
    const fix = await controller.correct(
      { id: EVENT, childId: ci.id },
      {
        intent_id: 'intent-fix-0010',
        organization_id: ORG,
        occurred_at: '2026-11-12T09:20:00.000Z',
        reason: 'Scanner duplicate',
      },
      req('operator'),
    );
    const corrected = await controller.decide(
      { id: EVENT },
      decisionBody({
        intent_id: 'intent-dec-0011',
        check_in_id: fix.id,
        outcome: 'ABSENT',
        reason: 'Left before start',
        expected_version: 1,
      }),
      req('decider'),
    );
    expect(corrected.version).toBe(2);
    expect(decisions[0]).toMatchObject({ version: 1, outcome: 'PRESENT' });
    expect(checkIns.find((row) => row.id === ci.id)).toMatchObject({
      corrects_id: null,
    });
    expect(corrected.derived_permissions).toEqual({
      media: false,
      feedback: false,
      messaging: false,
    });
    expect(
      [...touched].filter((model) => DISCLOSURE_MODELS.test(model)),
    ).toEqual([]);
  });
});
