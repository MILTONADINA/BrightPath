import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { CommEmergencyService } from './comm-emergency.service';
import { CommEmergencyController } from './comm-emergency.controller';
import {
  EmergencyWorkflowNotAdmitted,
  RELEASE_OPERATION_DISABLED,
  type CommEmergencyAdmissionSource,
} from './comm-emergency-admission';
import {
  EMERGENCY_ACK_DUPLICATE,
  EMERGENCY_ACK_NOT_HUMAN,
  EMERGENCY_ACK_NOT_RECIPIENT,
  EMERGENCY_CANCELLED,
  EMERGENCY_CONFIRMER_NOT_DISTINCT,
  EMERGENCY_INTENT_REUSED,
  EMERGENCY_STEP_NOT_ALLOWED,
  EMERGENCY_TEMPLATE_CLAIM_UNBACKED,
  EMERGENCY_TEMPLATE_NOT_APPROVED,
  NO_INCIDENT_EVIDENCE,
  acknowledgementFromDeliveryEvent,
  deriveEmergencyState,
  emergencyTransitionViolation,
  templateClaimViolation,
} from './comm-emergency-rules.helper';
import {
  COMM_CAPABILITY_NOT_GRANTED,
  DenyAllCommCapabilityGrants,
  type CommCapabilityGrantSource,
  type CommCapabilityRequest,
} from '../outbox/comm-capability-grants';
import { dropExplicitSmsOptOuts } from '../sms/sms-consent.helper';
import { SMS_EMERGENCY_INTENT_NOT_ADMITTED } from '../sms/sms-broadcast-intent';

/**
 * features/feature-09 FR-003 (BP-COMMS-EMERGENCY-001) and US-09.3. Emergency
 * communication is a separately activated workflow: disabled by default
 * (RELEASE.OPERATION.DISABLED), each step behind its own capability from a
 * deny-by-default grant source, two-person confirmation or a recorded exception,
 * false-alert cancel that stops escalation, human-only acknowledgement and an
 * after-action close. No priority flag, ordinary send capability or SMS intent flag
 * manufactures emergency authority.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '29999999-2222-4222-8222-222222222222';
const INITIATOR = '33333333-3333-4333-8333-333333333333';
const CONFIRMER = '44444444-4444-4444-8444-444444444444';
const RECIPIENT_A = '55555555-5555-4555-8555-555555555555';
const RECIPIENT_B = '66666666-6666-4666-8666-666666666666';
const OUTSIDER = '77777777-7777-4777-8777-777777777777';
let intentSeq = 0;
const intent = () =>
  `aaaaaaaa-aaaa-4aaa-8aaa-${String(++intentSeq).padStart(12, '0')}`;

type Row = Record<string, any>;

function harness(
  opts: {
    admitted?: boolean;
    grantTo?: (req: CommCapabilityRequest) => boolean;
  } = {},
) {
  const incidents: Row[] = [];
  const steps: Row[] = [];
  const audit: Row[] = [];
  const wheres: Row[] = [];
  const match = (row: Row, where: Row) =>
    Object.entries(where).every(([k, v]) => row[k] === v);
  const track = (where: Row) => {
    wheres.push(where);
    return where;
  };
  const prisma: Row = {
    organizations: {
      findFirst: jest.fn(async (args: { where: Row }) =>
        track(args.where).tenant_id === TENANT && args.where.id === SCHOOL
          ? { id: SCHOOL }
          : null,
      ),
    },
    comm_emergency_incidents: {
      findFirst: jest.fn(
        async (args: { where: Row }) =>
          incidents.find((r) => match(r, track(args.where))) ?? null,
      ),
      create: jest.fn(async (args: { data: Row }) => {
        const row = {
          id: `bbbbbbbb-bbbb-4bbb-8bbb-${String(incidents.length + 1).padStart(12, '0')}`,
          exception_reason: null,
          after_action_ref: null,
          created_at: new Date(),
          updated_at: new Date(),
          ...args.data,
        };
        incidents.push(row);
        return row;
      }),
      updateMany: jest.fn(async (args: { where: Row; data: Row }) => {
        const row = incidents.find((r) => match(r, track(args.where)));
        if (!row) return { count: 0 };
        for (const [k, v] of Object.entries(args.data)) {
          row[k] =
            v && typeof v === 'object' && 'increment' in v
              ? row[k] + v.increment
              : v;
        }
        return { count: 1 };
      }),
    },
    comm_emergency_steps: {
      findFirst: jest.fn(
        async (args: { where: Row }) =>
          steps.find((r) => match(r, track(args.where))) ?? null,
      ),
      findMany: jest.fn(async (args: { where: Row }) =>
        steps
          .filter((r) => match(r, track(args.where)))
          .sort((a, b) => a.seq - b.seq),
      ),
      create: jest.fn(async (args: { data: Row }) => {
        const row = {
          id: `cccccccc-cccc-4ccc-8ccc-${String(steps.length + 1).padStart(12, '0')}`,
          created_at: new Date(),
          ...args.data,
        };
        steps.push(row);
        return row;
      }),
    },
    audit_logs: {
      create: jest.fn(async (args: { data: Row }) => audit.push(args.data)),
    },
  };
  prisma.$transaction = jest.fn(async (fn: (tx: Row) => unknown) => fn(prisma));
  const requested: string[] = [];
  const grants: CommCapabilityGrantSource = {
    isGranted: async (req) => {
      requested.push(req.capability);
      return (opts.grantTo ?? (() => true))(req);
    },
  };
  const admission: CommEmergencyAdmissionSource = {
    isAdmitted: async () => opts.admitted ?? true,
  };
  const service = new CommEmergencyService(prisma as never, grants, admission);
  return { service, prisma, incidents, steps, audit, wheres, requested };
}

const initiateDto = (over: Row = {}) => ({
  intent_id: intent(),
  organization_id: SCHOOL,
  authority_ref: 'authority:principal-on-duty',
  purpose_code: 'life_safety',
  ...over,
});
const scoped = (over: Row = {}) => ({
  intent_id: intent(),
  organization_id: SCHOOL,
  ...over,
});
const escalateDto = (recipients = [RECIPIENT_A, RECIPIENT_B]) =>
  scoped({
    recipient_ids: recipients,
    manual_fallback_ref: 'fallback:phone-tree-v1',
  });

async function confirmedIncident(h: ReturnType<typeof harness>) {
  const inc = await h.service.initiate(TENANT, INITIATOR, initiateDto());
  await h.service.confirm(TENANT, CONFIRMER, inc.id, scoped());
  return inc;
}

describe('FR-003', () => {
  it('is disabled by default: every route answers RELEASE.OPERATION.DISABLED before any read', async () => {
    const prisma = { $transaction: jest.fn() };
    const service = new CommEmergencyService(
      prisma as never,
      new DenyAllCommCapabilityGrants(),
      new EmergencyWorkflowNotAdmitted(),
    );
    const controller = new CommEmergencyController(service);
    const req = { user: { tenant_id: TENANT, sub: INITIATOR } } as never;
    const id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
    const calls = [
      () => controller.initiate(initiateDto() as never, req),
      () => controller.confirm(id, scoped() as never, req),
      () =>
        controller.exception(
          id,
          scoped({ reason: 'confirmer absent today' }) as never,
          req,
        ),
      () => controller.escalate(id, escalateDto() as never, req),
      () => controller.acknowledge(id, scoped() as never, req),
      () =>
        controller.cancel(id, scoped({ reason: 'false alert' }) as never, req),
      () =>
        controller.close(
          id,
          scoped({ after_action_ref: 'aar:1' }) as never,
          req,
        ),
    ];
    for (const call of calls) {
      const err = await call().catch((e: unknown) => e);
      expect(err).toBeInstanceOf(NotFoundException);
      expect((err as NotFoundException).getResponse()).toEqual({
        code: RELEASE_OPERATION_DISABLED,
        message: 'This operation is not available',
        retryable: false,
      });
    }
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('once admitted, the deny-by-default grant source refuses every authority step', async () => {
    const h = harness({ grantTo: () => false });
    const id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
    const attempts = [
      h.service.initiate(TENANT, INITIATOR, initiateDto() as never),
      h.service.confirm(TENANT, CONFIRMER, id, scoped() as never),
      h.service.recordException(
        TENANT,
        INITIATOR,
        id,
        scoped({ reason: 'confirmer absent today' }) as never,
      ),
      h.service.escalate(TENANT, INITIATOR, id, escalateDto() as never),
      h.service.cancel(
        TENANT,
        INITIATOR,
        id,
        scoped({ reason: 'false alert' }) as never,
      ),
      h.service.close(
        TENANT,
        INITIATOR,
        id,
        scoped({ after_action_ref: 'aar:1' }) as never,
      ),
    ];
    for (const attempt of attempts) {
      await expect(attempt).rejects.toThrow(
        new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED),
      );
    }
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('each step asks for its own distinct capability; acknowledgement asks for none', async () => {
    const h = harness();
    const inc = await confirmedIncident(h);
    await h.service
      .recordException(
        TENANT,
        INITIATOR,
        inc.id,
        scoped({ reason: 'not used here' }) as never,
      )
      .catch(() => undefined);
    await h.service.escalate(TENANT, INITIATOR, inc.id, escalateDto() as never);
    await h.service.acknowledge(TENANT, RECIPIENT_A, inc.id, scoped() as never);
    await h.service.cancel(
      TENANT,
      INITIATOR,
      inc.id,
      scoped({ reason: 'false alert' }) as never,
    );
    await h.service.close(
      TENANT,
      INITIATOR,
      inc.id,
      scoped({ after_action_ref: 'aar:1' }) as never,
    );
    expect(h.requested).toEqual([
      'communication.emergency.initiate',
      'communication.emergency.confirm',
      'communication.emergency.exception',
      'communication.emergency.escalate',
      'communication.emergency.cancel',
      'communication.emergency.close',
    ]);
  });

  it('templates cannot claim safety, police presence, closure or a next update without evidence', () => {
    for (const claim of [
      'everyone_safe',
      'police_present',
      'site_closed',
      'next_update_at',
    ]) {
      expect(
        templateClaimViolation(null, [claim], NO_INCIDENT_EVIDENCE)?.code,
      ).toBe(EMERGENCY_TEMPLATE_CLAIM_UNBACKED);
    }
    expect(
      templateClaimViolation('all_safe_notice', [], NO_INCIDENT_EVIDENCE)?.code,
    ).toBe(EMERGENCY_TEMPLATE_CLAIM_UNBACKED);
    expect(
      templateClaimViolation('lockdown_v1', [], NO_INCIDENT_EVIDENCE)?.code,
    ).toBe(EMERGENCY_TEMPLATE_NOT_APPROVED);
    expect(templateClaimViolation(null, [], NO_INCIDENT_EVIDENCE)).toBeNull();
  });

  it('refuses an initiate whose template claims safety', async () => {
    const h = harness();
    await expect(
      h.service.initiate(
        TENANT,
        INITIATOR,
        initiateDto({ claims: ['everyone_safe'] }) as never,
      ),
    ).rejects.toThrow(
      new UnprocessableEntityException(EMERGENCY_TEMPLATE_CLAIM_UNBACKED),
    );
    expect(h.incidents).toHaveLength(0);
  });

  it('push delivery or provider acceptance never becomes an acknowledgement', () => {
    expect(
      acknowledgementFromDeliveryEvent({
        channel: 'push',
        status: 'delivered',
      }),
    ).toBeNull();
    expect(
      acknowledgementFromDeliveryEvent({ channel: 'sms', status: 'accepted' }),
    ).toBeNull();
    const steps = [
      {
        id: 's1',
        incident_id: 'i',
        seq: 1,
        kind: 'INITIATE',
        actor_id: INITIATOR,
        recipient_ids: [],
        ack_source: null,
        created_at: new Date(),
      },
      {
        id: 's2',
        incident_id: 'i',
        seq: 2,
        kind: 'CONFIRM',
        actor_id: CONFIRMER,
        recipient_ids: [],
        ack_source: null,
        created_at: new Date(),
      },
      {
        id: 's3',
        incident_id: 'i',
        seq: 3,
        kind: 'ESCALATE',
        actor_id: INITIATOR,
        recipient_ids: [RECIPIENT_A],
        ack_source: null,
        created_at: new Date(),
      },
    ];
    expect(
      emergencyTransitionViolation(
        {
          kind: 'ACKNOWLEDGE',
          actorId: RECIPIENT_A,
          initiatedBy: INITIATOR,
          ackSource: 'push_delivered',
        },
        steps,
      )?.code,
    ).toBe(EMERGENCY_ACK_NOT_HUMAN);
  });

  it('the SMS emergency intent flag no longer relaxes consent: it is refused before any read', async () => {
    const prisma = {
      $queryRaw: jest.fn(),
      message_opt_ins: { findMany: jest.fn() },
    };
    await expect(
      dropExplicitSmsOptOuts(
        prisma as never,
        TENANT,
        [{ phone: '+254700000000', name: 'G', userId: OUTSIDER }],
        'emergency',
      ),
    ).rejects.toThrow(
      new ForbiddenException(SMS_EMERGENCY_INTENT_NOT_ADMITTED),
    );
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.message_opt_ins.findMany).not.toHaveBeenCalled();
  });

  it('a routine SMS with a failed consent lookup withholds linked recipients', async () => {
    const prisma = {
      $queryRaw: jest.fn().mockRejectedValue(new Error('down')),
      message_opt_ins: {
        findMany: jest.fn().mockRejectedValue(new Error('down')),
      },
    };
    const out = await dropExplicitSmsOptOuts(
      prisma as never,
      TENANT,
      [{ phone: '+254700000000', name: 'G', userId: OUTSIDER }],
      'routine',
    );
    expect(out).toEqual([]);
  });

  it('every Prisma query carries both the tenant and the school predicate', async () => {
    const h = harness();
    const inc = await confirmedIncident(h);
    await h.service.escalate(TENANT, INITIATOR, inc.id, escalateDto() as never);
    expect(h.wheres.length).toBeGreaterThan(0);
    for (const where of h.wheres) {
      expect(where.tenant_id).toBe(TENANT);
      // organizations is keyed by its own id; every other table by organization_id.
      expect(where.organization_id === SCHOOL || where.id === SCHOOL).toBe(
        true,
      );
    }
  });

  it('an incident in another school is unavailable', async () => {
    const h = harness();
    const inc = await h.service.initiate(TENANT, INITIATOR, initiateDto());
    await expect(
      h.service.confirm(
        TENANT,
        CONFIRMER,
        inc.id,
        scoped({ organization_id: OTHER_SCHOOL }) as never,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('US-09.3', () => {
  it('an ordinary sender with a high-priority message holds no emergency authority', async () => {
    const h = harness({
      grantTo: (req) => req.capability === 'communication.outbox.enqueue',
    });
    await expect(
      h.service.initiate(TENANT, INITIATOR, {
        ...initiateDto(),
        priority: 'high',
      } as never),
    ).rejects.toThrow(new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED));
    expect(h.incidents).toHaveLength(0);
  });

  it('a duplicate initiate with the same intent returns the same incident; a changed body conflicts', async () => {
    const h = harness();
    const dto = initiateDto();
    const first = await h.service.initiate(TENANT, INITIATOR, dto);
    const again = await h.service.initiate(TENANT, INITIATOR, { ...dto });
    expect(again.id).toBe(first.id);
    expect(h.incidents).toHaveLength(1);
    await expect(
      h.service.initiate(TENANT, INITIATOR, { ...dto, purpose_code: 'other' }),
    ).rejects.toThrow(new ConflictException(EMERGENCY_INTENT_REUSED));
  });

  it('the initiator cannot confirm their own alert, and escalation waits for confirmation', async () => {
    const h = harness();
    const inc = await h.service.initiate(TENANT, INITIATOR, initiateDto());
    await expect(
      h.service.confirm(TENANT, INITIATOR, inc.id, scoped() as never),
    ).rejects.toThrow(new ForbiddenException(EMERGENCY_CONFIRMER_NOT_DISTINCT));
    await expect(
      h.service.escalate(TENANT, INITIATOR, inc.id, escalateDto() as never),
    ).rejects.toThrow(new ConflictException(EMERGENCY_STEP_NOT_ALLOWED));
  });

  it('false alert with an absent confirmer: exception, escalate, cancel stops escalation, close', async () => {
    const h = harness();
    const inc = await h.service.initiate(TENANT, INITIATOR, initiateDto());
    const ex = await h.service.recordException(
      TENANT,
      INITIATOR,
      inc.id,
      scoped({ reason: 'second authority absent off site' }) as never,
    );
    expect(ex.state).toBe('confirmed');
    await h.service.escalate(TENANT, INITIATOR, inc.id, escalateDto() as never);
    const cancelled = await h.service.cancel(
      TENANT,
      INITIATOR,
      inc.id,
      scoped({ reason: 'false alert' }) as never,
    );
    expect(cancelled.state).toBe('cancelled');
    await expect(
      h.service.escalate(TENANT, INITIATOR, inc.id, escalateDto() as never),
    ).rejects.toThrow(new ConflictException(EMERGENCY_CANCELLED));
    await expect(
      h.service.acknowledge(TENANT, RECIPIENT_A, inc.id, scoped() as never),
    ).rejects.toThrow(new ConflictException(EMERGENCY_STEP_NOT_ALLOWED));
    const closed = await h.service.close(
      TENANT,
      INITIATOR,
      inc.id,
      scoped({ after_action_ref: 'aar:false-alert-1' }) as never,
    );
    expect(closed.state).toBe('closed');
    expect(h.incidents[0].after_action_ref).toBe('aar:false-alert-1');
    expect(h.incidents[0].exception_reason).toBe(
      'second authority absent off site',
    );
    expect(h.audit.map((a) => a.changes.event)).toEqual([
      'emergency.initiated',
      'emergency.exception.recorded',
      'emergency.escalated',
      'emergency.cancelled',
      'emergency.closed',
    ]);
  });

  it('acknowledgement is the named recipient’s own act, once; an unreachable recipient leaves it open', async () => {
    const h = harness();
    const inc = await confirmedIncident(h);
    await h.service.escalate(TENANT, INITIATOR, inc.id, escalateDto() as never);
    await expect(
      h.service.close(
        TENANT,
        INITIATOR,
        inc.id,
        scoped({ after_action_ref: 'aar:1' }) as never,
      ),
    ).rejects.toThrow(new ConflictException(EMERGENCY_STEP_NOT_ALLOWED));
    await expect(
      h.service.acknowledge(TENANT, OUTSIDER, inc.id, scoped() as never),
    ).rejects.toThrow(new ForbiddenException(EMERGENCY_ACK_NOT_RECIPIENT));
    const ack = await h.service.acknowledge(
      TENANT,
      RECIPIENT_A,
      inc.id,
      scoped() as never,
    );
    expect(ack.state).toBe('acknowledged');
    expect(h.steps.at(-1)).toMatchObject({
      ack_source: 'recipient_authenticated',
      capability: null,
    });
    await expect(
      h.service.acknowledge(TENANT, RECIPIENT_A, inc.id, scoped() as never),
    ).rejects.toThrow(new ConflictException(EMERGENCY_ACK_DUPLICATE));
    // RECIPIENT_B never acknowledges: no step is ever derived for them.
    expect(
      h.steps.filter(
        (s) => s.kind === 'ACKNOWLEDGE' && s.actor_id === RECIPIENT_B,
      ),
    ).toHaveLength(0);
    const closed = await h.service.close(
      TENANT,
      INITIATOR,
      inc.id,
      scoped({ after_action_ref: 'aar:2' }) as never,
    );
    expect(closed.state).toBe('closed');
  });

  it('derives state only from steps', () => {
    expect(deriveEmergencyState([{ seq: 1, kind: 'INITIATE' }])).toBe(
      'initiated',
    );
    expect(
      deriveEmergencyState([
        { seq: 3, kind: 'ESCALATE' },
        { seq: 1, kind: 'INITIATE' },
        { seq: 2, kind: 'CONFIRM' },
      ]),
    ).toBe('escalated');
  });
});

describe('feature-09 emergency acceptance scenarios', () => {
  it('BP-BLUEPRINT-0281-R02-AC-001 FR-003: installed SMS or push, with ordinary channel admission, neither enables emergency nor grants override', async () => {
    // Ordinary admission: every ordinary communication capability granted, every
    // emergency capability withheld; the workflow itself is not admitted.
    const ordinary = (req: CommCapabilityRequest) =>
      !req.capability.startsWith('communication.emergency.');
    const notAdmitted = new CommEmergencyService(
      { $transaction: jest.fn() } as never,
      { isGranted: async (req) => ordinary(req) },
      new EmergencyWorkflowNotAdmitted(),
    );
    await expect(
      notAdmitted.initiate(TENANT, INITIATOR, {
        ...initiateDto(),
        channel: 'sms',
        override: true,
      } as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    // Even when the workflow is admitted, ordinary admission cannot escalate or
    // initiate an override or voice recording.
    const h = harness({ grantTo: ordinary });
    for (const attempt of [
      h.service.initiate(TENANT, INITIATOR, {
        ...initiateDto(),
        override: true,
        voice_recording: true,
      } as never),
      h.service.escalate(
        TENANT,
        INITIATOR,
        'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        escalateDto() as never,
      ),
    ]) {
      await expect(attempt).rejects.toThrow(
        new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED),
      );
    }
    expect(h.incidents).toHaveLength(0);
    expect(h.steps).toHaveLength(0);
    // An SMS broadcast marked emergency is refused: SMS is no emergency fallback.
    const prisma = {
      $queryRaw: jest.fn(),
      message_opt_ins: { findMany: jest.fn() },
    };
    await expect(
      dropExplicitSmsOptOuts(
        prisma as never,
        TENANT,
        [{ phone: '+254700000000', name: 'G', userId: OUTSIDER }],
        'emergency',
      ),
    ).rejects.toThrow(
      new ForbiddenException(SMS_EMERGENCY_INTENT_NOT_ADMITTED),
    );
  });

  it('BP-BLUEPRINT-0298-R01-AC-001 FR-003: a false alert, absent confirmer and unreachable recipient follow cancel/exception/fallback paths and an ordinary sender cannot override', async () => {
    const ordinaryOnly = harness({
      grantTo: (req) => req.capability === 'communication.outbox.enqueue',
    });
    await expect(
      ordinaryOnly.service.initiate(TENANT, INITIATOR, initiateDto() as never),
    ).rejects.toThrow(new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED));

    const h = harness();
    const inc = await h.service.initiate(TENANT, INITIATOR, initiateDto());
    // Absent confirmer: only a recorded exception admits escalation.
    await expect(
      h.service.escalate(TENANT, INITIATOR, inc.id, escalateDto() as never),
    ).rejects.toThrow(new ConflictException(EMERGENCY_STEP_NOT_ALLOWED));
    await h.service.recordException(
      TENANT,
      INITIATOR,
      inc.id,
      scoped({ reason: 'confirmer unreachable on site' }) as never,
    );
    // The escalation names the documented manual fallback for unreachable recipients.
    await h.service.escalate(TENANT, INITIATOR, inc.id, escalateDto() as never);
    expect(h.steps.at(-1)).toMatchObject({
      kind: 'ESCALATE',
      recipient_ids: [RECIPIENT_A, RECIPIENT_B],
    });
    // The unreachable recipient never acknowledges: the incident stays escalated, not acknowledged.
    expect(
      (
        await h.service.cancel(
          TENANT,
          INITIATOR,
          inc.id,
          scoped({ reason: 'false alert' }) as never,
        )
      ).state,
    ).toBe('cancelled');
    await expect(
      h.service.escalate(TENANT, INITIATOR, inc.id, escalateDto() as never),
    ).rejects.toThrow(new ConflictException(EMERGENCY_CANCELLED));
    expect(h.steps.filter((s) => s.kind === 'ACKNOWLEDGE')).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0299-R01-AC-001 FR-003: a template cannot claim safe, police, closure or a next update without incident evidence, and push delivery is no acknowledgement', async () => {
    const h = harness();
    for (const claim of [
      'everyone_safe',
      'police_present',
      'site_closed',
      'next_update_at',
    ]) {
      await expect(
        h.service.initiate(
          TENANT,
          INITIATOR,
          initiateDto({ claims: [claim] }) as never,
        ),
      ).rejects.toThrow(
        new UnprocessableEntityException(EMERGENCY_TEMPLATE_CLAIM_UNBACKED),
      );
    }
    expect(h.incidents).toHaveLength(0);
    // A push is delivered to the named recipient but no person acknowledges.
    const inc = await confirmedIncident(h);
    await h.service.escalate(TENANT, INITIATOR, inc.id, escalateDto() as never);
    expect(
      acknowledgementFromDeliveryEvent({
        channel: 'push',
        status: 'delivered',
      }),
    ).toBeNull();
    expect(h.steps.filter((s) => s.kind === 'ACKNOWLEDGE')).toHaveLength(0);
    expect(deriveEmergencyState(h.steps as never)).toBe('escalated');
    await expect(
      h.service.close(
        TENANT,
        INITIATOR,
        inc.id,
        scoped({ after_action_ref: 'aar:1' }) as never,
      ),
    ).rejects.toThrow(new ConflictException(EMERGENCY_STEP_NOT_ALLOWED));
  });
});
