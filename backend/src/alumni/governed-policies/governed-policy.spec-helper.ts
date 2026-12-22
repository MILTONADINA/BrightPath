import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import type { PolicyActor, PolicyDeps } from './governed-policy.ports';

export const ACTOR: PolicyActor = {
  tenantId: '11111111-1111-4111-8111-111111111111',
  organizationId: '22222222-2222-4222-8222-222222222222',
  userId: '33333333-3333-4333-8333-333333333333',
};
export const APPROVER = {
  ...ACTOR,
  userId: '44444444-4444-4444-8444-444444444444',
};
export const NOW = new Date('2026-12-22T10:00:00.000Z');
export const EVIDENCE = {
  intentId: 'idem-0001',
  reason: 'school decision',
  evidenceRef: 'receipt-1',
  provenance: 'school meeting',
};
export const VALUES = {
  timezone: 'Africa/Nairobi',
  startMinute: 1320,
  endMinute: 360,
  effectiveFrom: NOW.toISOString(),
  effectiveUntil: null,
};
export const CHOICE = {
  ...EVIDENCE,
  eventId: '55555555-5555-4555-8555-555555555555',
  participantId: '66666666-6666-4666-8666-666666666666',
  audience: 'school-survey',
  granted: true,
  expectedVersion: 0,
};

type Row = Record<string, unknown>;
/** Like the database, an omitted predicate matches every row. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([name, value]) => {
    if (name === 'OR')
      return (value as Row[]).some((either) => matches(row, either));
    if (value instanceof Date) return order(row[name]) === order(value);
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const cond = value as Row;
      if (cond.is) return matches(row[name] as Row, cond.is as Row);
      if (Array.isArray(cond.path)) {
        const payload = row[name] as Row;
        return String(payload[String(cond.path[0])]) <= String(cond.lte);
      }
      if (Array.isArray(cond.in)) return cond.in.includes(row[name]);
      if (row[name] === null || row[name] === undefined) return false;
      if ('lte' in cond) return order(row[name]) <= order(cond.lte);
      if ('gt' in cond) return order(row[name]) > order(cond.gt);
    }
    return row[name] === value;
  });
}

function order(value: unknown): number | string {
  if (value instanceof Date) return value.getTime();
  return typeof value === 'number' ? value : String(value);
}

function sorted(rows: Row[], orderBy?: Row | Row[]): Row[] {
  const keys = orderBy ? [orderBy].flat().flatMap(Object.entries) : [];
  return [...rows].sort((a, b) => {
    for (const [name, direction] of keys) {
      const x = order(a[name]),
        y = order(b[name]);
      if (x !== y) return (x < y ? -1 : 1) * (direction === 'desc' ? -1 : 1);
    }
    return 0;
  });
}

export function fixture() {
  const receipts: Row[] = [],
    quiet: Row[] = [],
    grants: Row[] = [],
    responses: Row[] = [];
  const school = {
    tenant_id: ACTOR.tenantId,
    organization_id: ACTOR.organizationId,
  };
  const bindings: Row[] = [
    { ...school, principal_id: ACTOR.userId, student_id: 'student-1' },
  ];
  const registrations: Row[] = [
    {
      id: CHOICE.participantId,
      event_id: CHOICE.eventId,
      tenant_id: ACTOR.tenantId,
      alumni_events: school,
      alumni: { ...school, student_id: 'student-1', students: school },
    },
  ];
  type Query = { where: Row; orderBy?: Row | Row[]; take?: number };
  const model = (rows: Row[]) => ({
    findFirst: jest.fn(({ where, orderBy }: Query) =>
      Promise.resolve(
        sorted(
          rows.filter((r) => matches(r, where)),
          orderBy,
        )[0] ?? null,
      ),
    ),
    findMany: jest.fn(({ where, orderBy, take }: Query) =>
      Promise.resolve(
        sorted(
          rows.filter((r) => matches(r, where)),
          orderBy,
        ).slice(0, take),
      ),
    ),
    updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
      const found = rows.filter((r) => matches(r, where));
      found.forEach((r) => Object.assign(r, data));
      return Promise.resolve({ count: found.length });
    }),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = {
        id: `row-${rows.length + 1}`,
        created_at: NOW,
        withdrawn_at: null,
        revoked_at: null,
        ...data,
      };
      rows.push(row);
      return Promise.resolve(row);
    }),
  });
  const disclosure: Row[] = [],
    approvals: Row[] = [];
  const transaction: jest.Mock<
    Promise<unknown>,
    [(tx: object) => Promise<unknown>]
  > = jest.fn(async (work: (tx: object) => Promise<unknown>) => {
    const before = [
      receipts.length,
      quiet.length,
      grants.length,
      responses.length,
      disclosure.length,
      approvals.length,
    ];
    try {
      return await work(db);
    } catch (error) {
      receipts.splice(before[0]);
      quiet.splice(before[1]);
      grants.splice(before[2]);
      responses.splice(before[3]);
      disclosure.splice(before[4]);
      approvals.splice(before[5]);
      throw error;
    }
  });
  const db = {
    alumni_governed_policy_receipts: model(receipts),
    alumni_quiet_hours_policies: model(quiet),
    alumni_event_feedback_grants: model(grants),
    alumni_event_feedback_responses: model(responses),
    alumni_directory_disclosure_policies: model(disclosure),
    alumni_cost_owner_approvals: model(approvals),
    alumni_identity_bindings: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(bindings.find((r) => matches(r, where)) ?? null),
      ),
    },
    alumni_event_registrations: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(registrations.find((r) => matches(r, where)) ?? null),
      ),
    },
    $executeRaw: jest.fn(() => Promise.resolve(1)),
    $transaction: transaction,
  };
  const audit = { logAwait: jest.fn(() => Promise.resolve()) };
  const ports = {
    admitted: jest.fn(() => Promise.resolve(true)),
    canPreparePolicy: jest.fn(() => Promise.resolve(true)),
    isNamedApprover: jest.fn(() => Promise.resolve(true)),
    actingOrganizationId: jest.fn(() =>
      Promise.resolve<string | null>(ACTOR.organizationId),
    ),
  };
  const prisma = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: 'postgresql://localhost/alumni_test',
    }),
  });
  Object.defineProperties(
    prisma,
    Object.fromEntries(
      Object.entries(db).map(([name, value]) => [name, { value }]),
    ),
  );
  const deps: PolicyDeps = { prisma, audit, ports };
  return {
    deps,
    db,
    audit,
    ports,
    receipts,
    quiet,
    grants,
    responses,
    bindings,
    disclosure,
    approvals,
  };
}

/** Stands for signed admission in consumer tests; production defaults refuse. */
export const ADMITTED_PORTS = {
  admitted: () => Promise.resolve(true),
  canPreparePolicy: () => Promise.resolve(true),
  isNamedApprover: () => Promise.resolve(true),
  actingOrganizationId: () => Promise.resolve<string | null>(null),
};

/** The governed receipt behind each grant row a consumer test seeds. */
export function grantReceipts(grants: ReadonlyArray<Row>) {
  return {
    findFirst: jest.fn(({ where }: { where: { stream: string } }) => {
      const [, eventId, participantId] = where.stream.split(':');
      const grant = grants.find(
        (g) => g.event_id === eventId && g.participant_id === participantId,
      );
      return Promise.resolve(
        grant
          ? {
              operation: 'FEEDBACK_GRANT',
              target_id: grant.id,
              created_at: grant.granted_at,
            }
          : null,
      );
    }),
  };
}

/** A published quiet-hours version as current() reads it. */
export function quietReceipt(startMinute: number, endMinute: number) {
  return {
    id: 'quiet-receipt',
    target_id: 'quiet-row',
    version_no: 1,
    payload: {
      timezone: 'Africa/Nairobi',
      startMinute,
      endMinute,
      effectiveFrom: '2026-01-01T00:00:00.000Z',
      effectiveUntil: null,
    },
  };
}

export function raceError(code: string) {
  return new Prisma.PrismaClientKnownRequestError('concurrent writer', {
    code,
    clientVersion: 'test',
  });
}
