import { selectHonouringPrisma } from '../../common/testing/prisma-select.spec-helper';
import {
  publishedResponseType,
  routeResponseMismatches,
} from '../../common/testing/response-shape.spec-helper';
import {
  RESPONSE_DTO_KEY,
  declaredResponseKeys,
  projectResponse,
} from '../../common/validation/response-projection';
import { CommEmergencyStepResponseDto } from '../dto/comm-emergency.dto';
import type { CommCapabilityGrantSource } from '../outbox/comm-capability-grants';
import type { CommEmergencyAdmissionSource } from './comm-emergency-admission';
import { CommEmergencyController } from './comm-emergency.controller';
import { CommEmergencyService } from './comm-emergency.service';

/**
 * INV-CONTRACT-023 / feature 53 FR-001 + FR-006: the six emergency step routes
 * (made explicit by G2.2) publish CommEmergencyStepResponseDto and project onto
 * it. Each route runs through the controller and the REAL service and mapper
 * against a Prisma double that stores whole comm_emergency_steps rows (every
 * schema.prisma column, including actor_id, reason, recipient_ids and
 * request_digest), so a row spread could not hide behind the mapper.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const INITIATOR = '33333333-3333-4333-8333-333333333333';
const CONFIRMER = '44444444-4444-4444-8444-444444444444';
const RECIPIENT = '55555555-5555-4555-8555-555555555555';
const AT = new Date('2026-11-28T08:00:00.000Z');
const STEP_ROUTES = [
  'confirm',
  'exception',
  'escalate',
  'acknowledge',
  'cancel',
  'close',
] as const;

type Row = Record<string, unknown>;

let seq = 0;
const uuid = (prefix: string) =>
  `${prefix}-aaaa-4aaa-8aaa-${String(++seq).padStart(12, '0')}`;

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([k, v]) => row[k] === v);
}

function table(defaults: () => Row) {
  const rows: Row[] = [];
  return {
    rows,
    findFirst: jest.fn(
      async (args: { where: Row }) =>
        rows.find((r) => matches(r, args.where)) ?? null,
    ),
    findMany: jest.fn(async (args: { where: Row }) =>
      rows
        .filter((r) => matches(r, args.where))
        .sort((a, b) => Number(a.seq) - Number(b.seq)),
    ),
    create: jest.fn(async (args: { data: Row }) => {
      const row = { ...defaults(), ...args.data };
      rows.push(row);
      return row;
    }),
    updateMany: jest.fn(async (args: { where: Row; data: Row }) => {
      const row = rows.find((r) => matches(r, args.where));
      if (!row) return { count: 0 };
      for (const [k, v] of Object.entries(args.data)) {
        const inc =
          v && typeof v === 'object' && 'increment' in v
            ? Number((v as { increment: unknown }).increment)
            : undefined;
        row[k] = inc === undefined ? v : Number(row[k]) + inc;
      }
      return { count: 1 };
    }),
  };
}

function harness() {
  const incidents = table(() => ({
    id: uuid('bbbbbbbb'),
    confirmations: 0,
    exception_reason: null,
    after_action_ref: null,
    created_at: AT,
    updated_at: AT,
  }));
  const steps = table(() => ({
    id: uuid('cccccccc'),
    capability: null,
    reason: null,
    recipient_ids: [],
    manual_fallback_ref: null,
    after_action_ref: null,
    ack_source: null,
    template_key: null,
    created_at: AT,
  }));
  const prisma: Row = {
    organizations: {
      findFirst: jest.fn(async () => ({ id: SCHOOL })),
    },
    comm_emergency_incidents: incidents,
    comm_emergency_steps: steps,
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  prisma.$transaction = jest.fn(async (fn: (tx: Row) => unknown) => fn(prisma));
  const grants: CommCapabilityGrantSource = { isGranted: async () => true };
  const admission: CommEmergencyAdmissionSource = {
    isAdmitted: async () => true,
  };
  const service = new CommEmergencyService(
    selectHonouringPrisma(prisma) as never,
    grants,
    admission,
  );
  return { controller: new CommEmergencyController(service), steps };
}

const req = (sub: string) => ({ user: { tenant_id: TENANT, sub } }) as never;
const scoped = (over: Row = {}) =>
  ({ intent_id: uuid('dddddddd'), organization_id: SCHOOL, ...over }) as never;

/** Drives every step route once through the controller; returns each body. */
async function runAllSteps(): Promise<{
  bodies: Record<(typeof STEP_ROUTES)[number], unknown>;
  stepRows: Row[];
}> {
  const h = harness();
  const c = h.controller;
  const a = await c.initiate(
    scoped({ authority_ref: 'authority:duty', purpose_code: 'life_safety' }),
    req(INITIATOR),
  );
  const confirm = await c.confirm(a.id, scoped(), req(CONFIRMER));
  const escalate = await c.escalate(
    a.id,
    scoped({
      recipient_ids: [RECIPIENT],
      manual_fallback_ref: 'fallback:phone-tree-v1',
    }),
    req(INITIATOR),
  );
  const acknowledge = await c.acknowledge(a.id, scoped(), req(RECIPIENT));
  const close = await c.close(
    a.id,
    scoped({ after_action_ref: 'aar:1' }),
    req(INITIATOR),
  );
  const b = await c.initiate(
    scoped({ authority_ref: 'authority:duty', purpose_code: 'life_safety' }),
    req(INITIATOR),
  );
  const exception = await c.exception(
    b.id,
    scoped({ reason: 'second authority absent off site' }),
    req(INITIATOR),
  );
  const cancel = await c.cancel(
    b.id,
    scoped({ reason: 'false alert' }),
    req(INITIATOR),
  );
  return {
    bodies: { confirm, exception, escalate, acknowledge, cancel, close },
    stepRows: h.steps.rows,
  };
}

describe('INV-CONTRACT-023 emergency step routes match their published DTO', () => {
  it('BP-BLUEPRINT-0387-001 FR-006 every step route publishes and projects onto CommEmergencyStepResponseDto', () => {
    for (const route of STEP_ROUTES) {
      expect(publishedResponseType(CommEmergencyController, route)).toBe(
        CommEmergencyStepResponseDto,
      );
      const handler: unknown = (
        CommEmergencyController.prototype as Record<string, unknown>
      )[route];
      expect(Reflect.getMetadata(RESPONSE_DTO_KEY, handler as object)).toBe(
        CommEmergencyStepResponseDto,
      );
    }
  });

  it('BP-BLUEPRINT-0387-001 FR-001 each serialised step body has exactly the DTO keys (real service, whole-row double)', async () => {
    const { bodies, stepRows } = await runAllSteps();
    // The double stored whole rows: the private columns exist and must not leak.
    expect(stepRows.some((r) => r.actor_id && r.request_digest)).toBe(true);
    const keys = [...declaredResponseKeys(CommEmergencyStepResponseDto)].sort();
    for (const route of STEP_ROUTES) {
      const body = bodies[route];
      expect(
        routeResponseMismatches(CommEmergencyController, route, body),
      ).toEqual([]);
      const wire = JSON.parse(JSON.stringify(body)) as Row;
      expect(Object.keys(wire).sort()).toEqual(keys);
      expect(wire.created_at).toBe(AT.toISOString());
      // The interceptor's projection is the identity on a conforming body.
      expect(projectResponse(CommEmergencyStepResponseDto, body)).toEqual(body);
    }
    expect(Object.values(bodies).map((b) => (b as Row).kind)).toEqual([
      'CONFIRM',
      'EXCEPTION',
      'ESCALATE',
      'ACKNOWLEDGE',
      'CANCEL',
      'CLOSE',
    ]);
  });
});
