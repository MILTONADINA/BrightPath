import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { CommEmergencyService } from '../emergency/comm-emergency.service';
import type { CommEmergencyAdmissionSource } from '../emergency/comm-emergency-admission';
import {
  EMERGENCY_CANCELLED,
  EMERGENCY_INCIDENT_UNAVAILABLE,
  EMERGENCY_INTENT_REUSED,
  EMERGENCY_REASON_REQUIRED,
  EMERGENCY_STEP_NOT_ALLOWED,
} from '../emergency/comm-emergency-rules.helper';
import {
  COMM_CAPABILITY_NOT_GRANTED,
  type CommCapabilityGrantSource,
  type CommCapabilityRequest,
} from '../outbox/comm-capability-grants';

/**
 * features/feature-09 FR-019 (BP-COMMS-VERIFICATION-001) with FR-003: false-alert
 * cancellation and duplicate-alert containment in the emergency workflow. Each case
 * injects one fault (a false alert, a retried request, a missing capability, a reused
 * intent) and asserts that escalation cannot continue or repeat. Mutation proof: drop
 * the guard the case names (CANCEL in ALLOWED_FROM, the intent replay lookup, the
 * cancel capability) and the case fails. Written, not run.
 *
 * Not asserted here (open, see PR-NOTES): two initiates with DIFFERENT intents for the
 * same school and purpose create two incidents; the spec names "duplicate alert
 * containment" without defining the duplicate key, so no merge rule is invented.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const OTHER_SCHOOL = '29999999-2222-4222-8222-222222222222';
const INITIATOR = '33333333-3333-4333-8333-333333333333';
const CONFIRMER = '44444444-4444-4444-8444-444444444444';
const RECIPIENT_A = '55555555-5555-4555-8555-555555555555';
const RECIPIENT_B = '66666666-6666-4666-8666-666666666666';
let intentSeq = 0;
const intent = () =>
  `abababab-abab-4bab-8bab-${String(++intentSeq).padStart(12, '0')}`;

type Row = Record<string, any>;

function harness(
  grantTo: (req: CommCapabilityRequest) => boolean = () => true,
) {
  const incidents: Row[] = [];
  const steps: Row[] = [];
  const audit: Row[] = [];
  const match = (row: Row, where: Row) =>
    Object.entries(where).every(([k, v]) => row[k] === v);
  const prisma: Row = {
    organizations: {
      findFirst: jest.fn(async (args: { where: Row }) =>
        args.where.tenant_id === TENANT && args.where.id === SCHOOL
          ? { id: SCHOOL }
          : null,
      ),
    },
    comm_emergency_incidents: {
      findFirst: jest.fn(
        async (args: { where: Row }) =>
          incidents.find((r) => match(r, args.where)) ?? null,
      ),
      create: jest.fn(async (args: { data: Row }) => {
        const row = {
          id: `bcbcbcbc-bcbc-4cbc-8cbc-${String(incidents.length + 1).padStart(12, '0')}`,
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
        const row = incidents.find((r) => match(r, args.where));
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
          steps.find((r) => match(r, args.where)) ?? null,
      ),
      findMany: jest.fn(async (args: { where: Row }) =>
        steps.filter((r) => match(r, args.where)).sort((a, b) => a.seq - b.seq),
      ),
      create: jest.fn(async (args: { data: Row }) => {
        const row = {
          id: `cdcdcdcd-cdcd-4dcd-8dcd-${String(steps.length + 1).padStart(12, '0')}`,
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
  const grants: CommCapabilityGrantSource = {
    isGranted: async (req) => grantTo(req),
  };
  const admission: CommEmergencyAdmissionSource = {
    isAdmitted: async () => true,
  };
  const service = new CommEmergencyService(prisma as never, grants, admission);
  return { service, incidents, steps, audit };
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
const escalateDto = (over: Row = {}) =>
  scoped({
    recipient_ids: [RECIPIENT_A, RECIPIENT_B],
    manual_fallback_ref: 'fallback:phone-tree-v1',
    ...over,
  });

async function confirmed(h: ReturnType<typeof harness>) {
  const inc = await h.service.initiate(TENANT, INITIATOR, initiateDto());
  await h.service.confirm(TENANT, CONFIRMER, inc.id, scoped() as never);
  return inc;
}

const kinds = (h: ReturnType<typeof harness>) => h.steps.map((s) => s.kind);

describe('FR-019 false-alert cancellation', () => {
  it('a false alert cancelled before escalation never reaches a recipient', async () => {
    const h = harness();
    const inc = await h.service.initiate(TENANT, INITIATOR, initiateDto());
    const cancelled = await h.service.cancel(
      TENANT,
      INITIATOR,
      inc.id,
      scoped({ reason: 'false alert: drill misfire' }) as never,
    );
    expect(cancelled.state).toBe('cancelled');
    await expect(
      h.service.escalate(TENANT, INITIATOR, inc.id, escalateDto() as never),
    ).rejects.toThrow(new ConflictException(EMERGENCY_CANCELLED));
    await expect(
      h.service.confirm(TENANT, CONFIRMER, inc.id, scoped() as never),
    ).rejects.toThrow(new ConflictException(EMERGENCY_STEP_NOT_ALLOWED));
    expect(kinds(h)).toEqual(['INITIATE', 'CANCEL']);
    expect(h.steps.some((s) => (s.recipient_ids ?? []).length > 0)).toBe(false);
  });

  it('a cancel after escalation stops further escalation and acknowledgement', async () => {
    const h = harness();
    const inc = await confirmed(h);
    await h.service.escalate(TENANT, INITIATOR, inc.id, escalateDto() as never);
    await h.service.cancel(
      TENANT,
      CONFIRMER,
      inc.id,
      scoped({ reason: 'false alert' }) as never,
    );
    await expect(
      h.service.escalate(TENANT, INITIATOR, inc.id, escalateDto() as never),
    ).rejects.toThrow(new ConflictException(EMERGENCY_CANCELLED));
    await expect(
      h.service.acknowledge(TENANT, RECIPIENT_A, inc.id, scoped() as never),
    ).rejects.toThrow(new ConflictException(EMERGENCY_STEP_NOT_ALLOWED));
    expect(kinds(h).filter((k) => k === 'ESCALATE')).toHaveLength(1);
  });

  it('a cancel without a reason is refused and leaves the alert open', async () => {
    const h = harness();
    const inc = await confirmed(h);
    await expect(
      h.service.cancel(
        TENANT,
        INITIATOR,
        inc.id,
        scoped({ reason: '   ' }) as never,
      ),
    ).rejects.toThrow(EMERGENCY_REASON_REQUIRED);
    expect(kinds(h)).toEqual(['INITIATE', 'CONFIRM']);
  });

  it('a cancel needs its own capability; holding every other emergency capability is not enough', async () => {
    const h = harness(
      (req) => req.capability !== 'communication.emergency.cancel',
    );
    const inc = await confirmed(h);
    await expect(
      h.service.cancel(
        TENANT,
        INITIATOR,
        inc.id,
        scoped({ reason: 'false alert' }) as never,
      ),
    ).rejects.toThrow(new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED));
    expect(kinds(h)).not.toContain('CANCEL');
  });

  it('a second cancel is refused; a retried cancel (same intent and body) replays the same step', async () => {
    const h = harness();
    const inc = await confirmed(h);
    const dto = scoped({ reason: 'false alert' });
    const first = await h.service.cancel(
      TENANT,
      INITIATOR,
      inc.id,
      dto as never,
    );
    const retried = await h.service.cancel(TENANT, INITIATOR, inc.id, {
      ...dto,
    } as never);
    expect(retried).toMatchObject({
      id: first.id,
      seq: first.seq,
      kind: 'CANCEL',
    });
    await expect(
      h.service.cancel(
        TENANT,
        INITIATOR,
        inc.id,
        scoped({ reason: 'again' }) as never,
      ),
    ).rejects.toThrow(new ConflictException(EMERGENCY_STEP_NOT_ALLOWED));
    expect(kinds(h).filter((k) => k === 'CANCEL')).toHaveLength(1);
  });

  it('a cancel reusing an intent with a changed body conflicts', async () => {
    const h = harness();
    const inc = await confirmed(h);
    const dto = scoped({ reason: 'false alert' });
    await h.service.cancel(TENANT, INITIATOR, inc.id, dto as never);
    await expect(
      h.service.cancel(TENANT, INITIATOR, inc.id, {
        ...dto,
        reason: 'other',
      } as never),
    ).rejects.toThrow(new ConflictException(EMERGENCY_INTENT_REUSED));
  });

  it('a cancel naming another school cannot reach the incident', async () => {
    const h = harness();
    const inc = await confirmed(h);
    await expect(
      h.service.cancel(
        TENANT,
        INITIATOR,
        inc.id,
        scoped({
          organization_id: OTHER_SCHOOL,
          reason: 'false alert',
        }) as never,
      ),
    ).rejects.toThrow(new NotFoundException(EMERGENCY_INCIDENT_UNAVAILABLE));
    expect(kinds(h)).not.toContain('CANCEL');
  });
});

describe('FR-019 duplicate alert', () => {
  it('a retried initiate (same intent and body) yields one incident, one step and one audit row', async () => {
    const h = harness();
    const dto = initiateDto();
    const first = await h.service.initiate(TENANT, INITIATOR, dto);
    const second = await h.service.initiate(TENANT, INITIATOR, { ...dto });
    expect(second.id).toBe(first.id);
    expect(h.incidents).toHaveLength(1);
    expect(kinds(h)).toEqual(['INITIATE']);
    expect(h.audit).toHaveLength(1);
  });

  it('a retried escalation (same intent and body) does not escalate twice', async () => {
    const h = harness();
    const inc = await confirmed(h);
    const dto = escalateDto();
    await h.service.escalate(TENANT, INITIATOR, inc.id, dto as never);
    await h.service.escalate(TENANT, INITIATOR, inc.id, { ...dto } as never);
    expect(kinds(h).filter((k) => k === 'ESCALATE')).toHaveLength(1);
  });

  it('an escalation intent reused with a different audience conflicts instead of widening it', async () => {
    const h = harness();
    const inc = await confirmed(h);
    const dto = escalateDto();
    await h.service.escalate(TENANT, INITIATOR, inc.id, dto as never);
    await expect(
      h.service.escalate(TENANT, INITIATOR, inc.id, {
        ...dto,
        recipient_ids: [RECIPIENT_A, RECIPIENT_B, CONFIRMER],
      } as never),
    ).rejects.toThrow(new ConflictException(EMERGENCY_INTENT_REUSED));
    expect(
      h.steps.filter((s) => s.kind === 'ESCALATE')[0].recipient_ids,
    ).toEqual([RECIPIENT_A, RECIPIENT_B]);
  });
});
