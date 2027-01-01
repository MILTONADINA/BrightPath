/**
 * features/feature-09 FR-027 AC6. For each published capability the projection
 * and the operation's own authority check agree, granted and refused, for the
 * same caller. The REAL operation services run, sharing the projection's grant
 * and admission sources. Their database is a double that records that it was
 * reached and then fails: every one of these operations asks authority before
 * its first read, so "reached the database" means "authority passed".
 */
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { CommPreferenceService } from '../comm-preference.service';
import { CommEmergencyService } from '../emergency/comm-emergency.service';
import { COMM_EMERGENCY_ADMISSION } from '../emergency/comm-emergency-admission';
import { MessageReportService } from '../message-report.service';
import { CommModerationCaseListService } from '../moderation/comm-moderation-case-list.service';
import { CommModerationService } from '../moderation/comm-moderation.service';
import { COMM_CAPABILITY_GRANTS } from '../outbox/comm-capability-grants';
import { CommDispatchStateService } from '../outbox/comm-dispatch-state.service';
import { CommOutboxService } from '../outbox/comm-outbox.service';
import { UserBlockService } from '../user-block.service';
import { CommSafetyCapabilitiesService } from './comm-safety-capabilities.service';
import {
  COMM_SAFETY_CAPABILITIES,
  type CommSafetyCapability,
} from './comm-safety-capabilities.dto';
import {
  ACTOR,
  FakeAdmission,
  FakeGrants,
  OTHER_ACTOR,
  OTHER_TENANT,
  SCHOOL,
  SECOND_SCHOOL,
  TENANT,
  schoolTable,
} from './comm-safety-capabilities.spec-helper';

const ID = '88888888-8888-4888-8888-888888888888';
const intent = { intent_id: ID };
const reasoned = { intent_id: ID, reasons: 'recorded reasons' };
const scoped = { intent_id: ID, organization_id: SCHOOL };
const CALLER = { schoolId: SCHOOL, sessionId: null };

/** A database that only remembers whether anything was asked of it. */
function reachDouble() {
  const state = { reached: false };
  const reach = () => {
    state.reached = true;
    return Promise.reject(new Error('database reached'));
  };
  const model = new Proxy({}, { get: () => reach });
  const prisma = new Proxy(
    {},
    {
      get: (_target, key) => {
        if (key === 'then' || typeof key !== 'string') return undefined;
        return key.startsWith('$') ? reach : model;
      },
    },
  );
  return { state, prisma };
}

async function build() {
  const grants = new FakeGrants();
  const admission = new FakeAdmission();
  const database = reachDouble();
  const shared = [
    { provide: COMM_CAPABILITY_GRANTS, useValue: grants },
    { provide: COMM_EMERGENCY_ADMISSION, useValue: admission },
  ];
  const operations = await Test.createTestingModule({
    providers: [
      UserBlockService,
      MessageReportService,
      CommPreferenceService,
      CommDispatchStateService,
      CommOutboxService,
      CommModerationService,
      CommModerationCaseListService,
      CommEmergencyService,
      { provide: PrismaService, useValue: database.prisma },
      ...shared,
    ],
  }).compile();
  const projection = await Test.createTestingModule({
    providers: [
      CommSafetyCapabilitiesService,
      { provide: PrismaService, useValue: schoolTable() },
      ...shared,
    ],
  }).compile();
  return {
    grants,
    admission,
    database,
    block: operations.get(UserBlockService),
    report: operations.get(MessageReportService),
    preference: operations.get(CommPreferenceService),
    dispatch: operations.get(CommDispatchStateService),
    outbox: operations.get(CommOutboxService),
    moderation: operations.get(CommModerationService),
    cases: operations.get(CommModerationCaseListService),
    emergency: operations.get(CommEmergencyService),
    projection: projection.get(CommSafetyCapabilitiesService),
  };
}

type Harness = Awaited<ReturnType<typeof build>>;

interface Operation {
  capability: CommSafetyCapability;
  name: string;
  /** The school the operation asks the grant source at; null for none. */
  at: string | null;
  /** FR-024.e: the grant asked when it is not the capability's own name. */
  asks?: 'communication.message.send';
  /** FR-024.b: moderation asks which schools hold it; the case picks one. */
  anySchool?: true;
  run: (h: Harness) => Promise<unknown>;
}

const OPERATIONS: Operation[] = [
  {
    capability: 'communication.block',
    asks: 'communication.message.send',
    name: 'block a user',
    at: SCHOOL,
    run: (h) =>
      h.block.block(
        TENANT,
        ACTOR,
        { ...intent, blockee_id: OTHER_ACTOR },
        CALLER,
      ),
  },
  {
    capability: 'communication.block',
    asks: 'communication.message.send',
    name: 'lift a block',
    at: SCHOOL,
    run: (h) =>
      h.block.lift(TENANT, ACTOR, ID, { ...intent, base_version: 1 }, CALLER),
  },
  {
    capability: 'communication.report',
    asks: 'communication.message.send',
    name: 'report a message',
    at: SCHOOL,
    run: (h) =>
      h.report.create(
        TENANT,
        ACTOR,
        {
          ...intent,
          conversation_id: ID,
          message_id: ID,
          purpose: 'abuse',
          reason_code: 'threat',
        },
        CALLER,
      ),
  },
  {
    capability: 'communication.preference.set',
    asks: 'communication.message.send',
    name: 'set a preference',
    at: SCHOOL,
    run: (h) =>
      h.preference.set(
        TENANT,
        ACTOR,
        {
          ...intent,
          person_ref: ID,
          purpose: 'guardian_messaging',
          channel: 'sms',
          state: 'opted_out',
        },
        CALLER,
      ),
  },
  {
    capability: 'communication.outbox.read',
    name: 'read a dispatch',
    at: SCHOOL,
    run: (h) => h.dispatch.read(TENANT, ACTOR, ID, { organization_id: SCHOOL }),
  },
  {
    capability: 'communication.outbox.read',
    name: 'list the outbox',
    at: SCHOOL,
    run: (h) => h.outbox.list(TENANT, ACTOR, { organization_id: SCHOOL }),
  },
  {
    capability: 'communication.moderation.view',
    name: 'view a case',
    at: SCHOOL,
    anySchool: true,
    run: (h) => h.moderation.view(TENANT, ACTOR, ID),
  },
  {
    capability: 'communication.moderation.triage',
    name: 'list cases',
    at: SCHOOL,
    anySchool: true,
    run: (h) => h.cases.list(TENANT, ACTOR, {}),
  },
  {
    capability: 'communication.moderation.triage',
    name: 'triage a case',
    at: SCHOOL,
    anySchool: true,
    run: (h) =>
      h.moderation.triage(TENANT, ACTOR, ID, {
        ...reasoned,
        outcome: 'accept',
      }),
  },
  {
    capability: 'communication.moderation.decide',
    name: 'decide a case',
    at: SCHOOL,
    anySchool: true,
    run: (h) =>
      h.moderation.decide(TENANT, ACTOR, ID, {
        ...reasoned,
        outcome: 'violation',
      }),
  },
  {
    capability: 'communication.moderation.appeal.resolve',
    name: 'resolve an appeal',
    at: SCHOOL,
    anySchool: true,
    run: (h) =>
      h.moderation.resolveAppeal(TENANT, ACTOR, ID, {
        ...reasoned,
        outcome: 'upheld',
      }),
  },
  {
    capability: 'communication.moderation.restrict',
    name: 'restrict under a decision',
    at: SCHOOL,
    anySchool: true,
    run: (h) =>
      h.moderation.restrict(TENANT, ACTOR, ID, {
        ...reasoned,
        scope: 'conversation_send',
        duration_hours: 1,
        conditions: 'conditions',
        notice: 'notice',
      }),
  },
  {
    capability: 'communication.moderation.restore',
    name: 'restore under a decision',
    at: SCHOOL,
    anySchool: true,
    run: (h) =>
      h.moderation.restore(TENANT, ACTOR, ID, {
        ...reasoned,
        remedies: [{ kind: 'participant_access', target_ref: ID }],
      }),
  },
  {
    capability: 'communication.emergency.initiate',
    name: 'initiate an incident',
    at: SCHOOL,
    run: (h) =>
      h.emergency.initiate(TENANT, ACTOR, {
        ...scoped,
        authority_ref: 'authority:duty',
        purpose_code: 'life_safety',
      }),
  },
  {
    capability: 'communication.emergency.confirm',
    name: 'confirm an incident',
    at: SCHOOL,
    run: (h) => h.emergency.confirm(TENANT, ACTOR, ID, scoped),
  },
  {
    capability: 'communication.emergency.exception',
    name: 'record an exception',
    at: SCHOOL,
    run: (h) =>
      h.emergency.recordException(TENANT, ACTOR, ID, {
        ...scoped,
        reason: 'second authority absent',
      }),
  },
  {
    capability: 'communication.emergency.escalate',
    name: 'escalate an incident',
    at: SCHOOL,
    run: (h) =>
      h.emergency.escalate(TENANT, ACTOR, ID, {
        ...scoped,
        recipient_ids: [OTHER_ACTOR],
        manual_fallback_ref: 'fallback:phone-tree',
      }),
  },
  {
    capability: 'communication.emergency.cancel',
    name: 'cancel an incident',
    at: SCHOOL,
    run: (h) =>
      h.emergency.cancel(TENANT, ACTOR, ID, {
        ...scoped,
        reason: 'false alert',
      }),
  },
  {
    capability: 'communication.emergency.close',
    name: 'close an incident',
    at: SCHOOL,
    run: (h) =>
      h.emergency.close(TENANT, ACTOR, ID, {
        ...scoped,
        after_action_ref: 'aar:1',
      }),
  },
];

const grantAsked = (operation: Operation) =>
  operation.asks ?? operation.capability;

/** What each side answers now, and the tuple each side asked the source. */
async function ask(h: Harness, operation: Operation) {
  h.database.state.reached = false;
  const before = h.grants.asked.length;
  const failure: unknown = await operation.run(h).then(
    () => null,
    (error: unknown) => error,
  );
  const operationAsked = h.grants.asked
    .slice(before)
    .find((r) => r.capability === grantAsked(operation));
  const answer = await h.projection.read(TENANT, ACTOR, SCHOOL, {
    support: false,
    secondFactorVerified: false,
    actingSchoolId: SCHOOL,
  });
  const projectionAsked = h.grants.asked
    .slice(before)
    .reverse()
    .find((r) => r.capability === grantAsked(operation));
  return {
    admits: h.database.state.reached,
    published: answer.capabilities.includes(operation.capability),
    failure,
    operationAsked,
    projectionAsked,
  };
}

/** "Second factor not proven" is said by `false` or by no key at all. */
function tuple(asked: object | undefined) {
  return Object.fromEntries(
    Object.entries(asked ?? {}).filter(
      ([key, value]) =>
        (key !== 'secondFactorVerified' || value !== false) &&
        (key !== 'sessionId' || value !== null),
    ),
  );
}

const REFUSALS = /COMM_CAPABILITY_NOT_GRANTED|This operation is not available/;

async function expectBothRefuse(h: Harness, operation: Operation) {
  const result = await ask(h, operation);
  expect(result).toMatchObject({ admits: false, published: false });
  expect(String(Object(result.failure).message)).toMatch(REFUSALS);
}

describe('FR-027 AC6 the projection agrees with each operation', () => {
  it('FR-027 AC6 covers every published capability with a real operation', () => {
    expect([...new Set(OPERATIONS.map((o) => o.capability))].sort()).toEqual(
      [...COMM_SAFETY_CAPABILITIES].sort(),
    );
  });

  it.each(OPERATIONS)(
    'FR-027 AC6 $capability: the projection and "$name" agree, granted and refused',
    async (operation) => {
      const h = await build();
      const { at, anySchool } = operation;
      const capability = grantAsked(operation);

      await expectBothRefuse(h, operation);

      // Everything the caller could hold except this capability at its scope.
      for (const other of COMM_SAFETY_CAPABILITIES) {
        if (other === operation.capability) continue;
        h.grants.grant(other, null);
        h.grants.grant(other, SCHOOL);
      }
      h.grants.grant(capability, at === null ? SCHOOL : null);
      // A school-scoped act is not opened by another school's grant; which case
      // a moderator may act on is the case's school (fr-024b-case-school.spec).
      if (!anySchool) h.grants.grant(capability, SECOND_SCHOOL);
      h.grants.grant(capability, at, { tenantId: OTHER_TENANT });
      h.grants.grant(capability, at, { actorId: OTHER_ACTOR });
      await expectBothRefuse(h, operation);

      h.grants.held.clear();
      h.grants.grant(capability, at);
      const granted = await ask(h, operation);
      expect(granted).toMatchObject({ admits: true, published: true });
      expect(tuple(granted.operationAsked)).toEqual({
        tenantId: TENANT,
        ...(anySchool ? {} : { organizationId: at }),
        actorId: ACTOR,
        capability,
      });
      expect(tuple(granted.projectionAsked)).toEqual(
        tuple(granted.operationAsked),
      );

      // Release admission refused: only the emergency workflow depends on it.
      h.admission.admitted = false;
      const unadmitted = await ask(h, operation);
      const needsAdmission = operation.capability.startsWith(
        'communication.emergency.',
      );
      expect(unadmitted).toMatchObject({
        admits: !needsAdmission,
        published: !needsAdmission,
      });
      h.admission.admitted = true;

      h.grants.held.clear();
      await expectBothRefuse(h, operation);
    },
  );
});
