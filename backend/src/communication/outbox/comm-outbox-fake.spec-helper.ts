/**
 * In-memory stand-in for the Prisma surface the outbox touches. It models what the
 * specs prove: the budget row lock (a transaction that selects the covering budget
 * FOR UPDATE holds a mutex until it settles), the single-statement lease claim,
 * compare-and-set updates, and per-table where-matching. It is a test double, not
 * production code.
 */

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const ACTOR = '33333333-3333-4333-8333-333333333333';
export const LEARNER_A = '44444444-4444-4444-8444-444444444444';
export const LEARNER_B = '55555555-5555-4555-8555-555555555555';
export const GUARDIAN_A = '66666666-6666-4666-8666-666666666666';
export const GUARDIAN_B = '77777777-7777-4777-8777-777777777777';
export const USER_A = '88888888-8888-4888-8888-888888888888';
export const USER_B = '99999999-9999-4999-8999-999999999999';
export const LINK_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const LINK_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const ENQUEUE_INTENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
export const OTHER_INTENT = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

export type Row = Record<string, unknown>;

const tick = () => new Promise((resolve) => setImmediate(resolve));

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (key === 'OR') {
      return (value as Row[]).some((clause) => matches(row, clause));
    }
    const actual = row[key];
    if (value && typeof value === 'object' && !(value instanceof Date)) {
      const op = value as Record<string, unknown>;
      if ('in' in op) return (op.in as unknown[]).includes(actual);
      if ('not' in op) return actual !== op.not;
      if ('lte' in op) return (actual as Date) <= (op.lte as Date);
      if ('gt' in op) return (actual as Date) > (op.gt as Date);
      if ('gte' in op || 'lt' in op) {
        const lowOk = !('gte' in op) || (actual as Date) >= (op.gte as Date);
        const highOk = !('lt' in op) || (actual as Date) < (op.lt as Date);
        return lowOk && highOk;
      }
    }
    return actual === value;
  });
}

export interface Fake {
  prisma: Record<string, unknown>;
  outbox: Row[];
  audit: Row[];
  acceptances: Row[];
  blocks: Row[];
  links: Row[];
  guardians: Row[];
  students: Row[];
  consents: Row[];
  /** Default: both fake parents have granted `communication` consent. */
  parentalConsents: Row[];
  preferences: Row[];
  budgets: Row[];
  quietHours: Row[];
  entitlement: { allowed: boolean };
  failNext: { audit: boolean };
}

export interface FakeOptions {
  budget?: Partial<Row> | null;
  links?: Row[];
  students?: Row[];
  guardians?: Row[];
  quietHours?: Row[];
}

export const BASE_BUDGET = {
  tenant_id: TENANT,
  version: 1,
  max_bytes_per_message: 1000,
  max_segments_per_message: 5,
  period_segment_allowance: 100,
  period_start: new Date('2000-01-01T00:00:00.000Z'),
  period_end: new Date('2999-01-01T00:00:00.000Z'),
};

export function activeLink(id: string, learner: string, person: string): Row {
  return {
    id,
    tenant_id: TENANT,
    learner_ref: learner,
    person_ref: person,
    purpose: 'guardian_messaging',
    state: 'established',
    effective_from: new Date('2026-01-01T00:00:00.000Z'),
    effective_to: null,
  };
}

export function buildFake(options: FakeOptions = {}): Fake {
  const outbox: Row[] = [];
  const audit: Row[] = [];
  const acceptances: Row[] = [];
  const blocks: Row[] = [];
  const consents: Row[] = [];
  const preferences: Row[] = [];
  const parentalConsents: Row[] = [
    [USER_A, LEARNER_A],
    [USER_B, LEARNER_B],
  ].map(([parent_id, student_id]) => ({
    tenant_id: TENANT,
    parent_id,
    student_id,
    consent_type: 'communication',
    granted: true,
  }));
  const links = options.links ?? [
    activeLink(LINK_A, LEARNER_A, GUARDIAN_A),
    activeLink(LINK_B, LEARNER_B, GUARDIAN_B),
  ];
  const students = options.students ?? [
    {
      id: LEARNER_A,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
    },
    {
      id: LEARNER_B,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
    },
  ];
  const guardians = options.guardians ?? [
    {
      id: GUARDIAN_A,
      tenant_id: TENANT,
      user_id: USER_A,
      phone_primary: '+255700000001',
      sms_opt_in: true,
    },
    {
      id: GUARDIAN_B,
      tenant_id: TENANT,
      user_id: USER_B,
      phone_primary: '+255700000002',
      sms_opt_in: true,
    },
  ];
  const budgets: Row[] =
    options.budget === null
      ? []
      : [{ ...BASE_BUDGET, ...(options.budget ?? {}) }];
  const entitlement = { allowed: true };
  const failNext = { audit: false };
  let lockTail: Promise<void> = Promise.resolve();
  let seq = 0;

  function table(rows: Row[], extra: Record<string, unknown> = {}) {
    return {
      findFirst: jest.fn(async (args: { where: Row }) => {
        await tick();
        return rows.find((row) => matches(row, args.where)) ?? null;
      }),
      findMany: jest.fn(async (args: { where: Row; take?: number }) => {
        await tick();
        return rows
          .filter((row) => matches(row, args.where))
          .slice(0, args.take);
      }),
      ...extra,
    };
  }

  const outboxTable = table(outbox, {
    createMany: jest.fn(async (args: { data: Row[] }) => {
      await tick();
      for (const data of args.data) {
        seq += 1;
        outbox.push({
          id: `outbox-${String(seq).padStart(3, '0')}`,
          generation: 0,
          attempt: 0,
          not_before: null,
          suppression_reason: null,
          released_at: null,
          // FR-013: the nullable column defaults to null, as in the database.
          delivery_state: null,
          // effect_id defaults to gen_random_uuid() in the database (@db.Uuid):
          // unique per row and UUID-shaped, as a provider echoes it back.
          effect_id: `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
          created_at: new Date(),
          ...data,
        });
      }
      return { count: args.data.length };
    }),
    updateMany: jest.fn(async (args: { where: Row; data: Row }) => {
      await tick();
      const target = outbox.find((row) => matches(row, args.where));
      if (!target) return { count: 0 };
      for (const [key, value] of Object.entries(args.data)) {
        // Prisma leaves a field unchanged when its value is undefined.
        if (value === undefined) continue;
        if (value && typeof value === 'object' && 'increment' in value) {
          target[key] =
            (target[key] as number) +
            (value as { increment: number }).increment;
        } else {
          target[key] = value;
        }
      }
      return { count: 1 };
    }),
    aggregate: jest.fn(async (args: { where: Row }) => {
      await tick();
      const sum = outbox
        .filter((row) => matches(row, args.where))
        .reduce((total, row) => total + (row.reserved_segments as number), 0);
      return { _sum: { reserved_segments: sum } };
    }),
  });

  function rawQuery(arg: unknown): Row[] {
    const text = Array.isArray(arg)
      ? (arg as string[]).join(' ')
      : ((arg as { sql?: string; strings?: string[] }).sql ??
        ((arg as { strings: string[] }).strings ?? []).join(' '));
    if (text.includes('communication_sms_budget_policies')) {
      return budgets.length ? [budgets[0]] : [];
    }
    if (text.includes('data_processing_consents')) return consents;
    if (text.includes('usage_counters')) {
      return [
        {
          entitled: entitlement.allowed,
          limit_value: null,
          reserved: entitlement.allowed,
        },
      ];
    }
    if (text.includes('WITH picked')) {
      const picked = outbox
        .filter((row) => row.state === 'queued')
        .slice(0, 50);
      for (const row of picked) {
        row.state = 'leased';
        row.generation = (row.generation as number) + 1;
        row.lease_expires_at = new Date(Date.now() + 60_000);
      }
      return picked.map((row) => ({ ...row }));
    }
    if (
      text.includes('lease_expires_at <') &&
      text.includes('RETURNING id, tenant_id')
    ) {
      return reclaim(
        'dispatching',
        'indeterminate',
        ((arg as { values?: unknown[] }).values ?? []).find(
          (value) => typeof value === 'string' && value.startsWith('LEASE_'),
        ) as string | undefined,
      );
    }
    if (text.includes('lease_expires_at <')) return reclaim('leased', 'queued');
    return [];
  }

  function reclaim(from: string, to: string, reason?: string): Row[] {
    const expired = outbox.filter(
      (row) =>
        row.state === from && (row.lease_expires_at as Date) < new Date(),
    );
    for (const row of expired) {
      row.state = to;
      if (reason) row.suppression_reason = reason;
      row.generation = (row.generation as number) + 1;
      row.lease_expires_at = null;
    }
    return expired.map((row) => ({ id: row.id, tenant_id: row.tenant_id }));
  }

  // FR-026 AC-006: the school's signed quiet-hours policy. The default fake school has
  // signed the explicit value 'none' (no quiet window), so FR-023 cases are unaffected;
  // a quiet-hours case replaces or empties this list.
  const quietHours: Row[] = options.quietHours ?? [
    {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      channel: 'sms',
      version: 1,
      window_kind: 'none',
      start_minute: null,
      end_minute: null,
      timezone: 'Africa/Dar_es_Salaam',
      effective_from: new Date('2000-01-01T00:00:00.000Z'),
      effective_to: null,
    },
  ];

  const base: Record<string, unknown> = {
    comm_outbox: outboxTable,
    comm_quiet_hours_policies: table(quietHours),
    comm_recipient_relationships: table(links),
    students: table(students),
    guardians: table(guardians),
    comm_user_blocks: table(blocks),
    communication_sms_budget_policies: table(budgets),
    tenants: {
      findUnique: jest.fn(async () => {
        await tick();
        return { timezone: 'UTC' };
      }),
    },
    message_opt_ins: table([]),
    parental_consents: table(parentalConsents),
    comm_preferences: table(preferences, {
      findFirst: jest.fn(async (args: { where: Row }) => {
        await tick();
        return (
          preferences
            .filter((row) => matches(row, args.where))
            .sort((a, b) => (b.version as number) - (a.version as number))[0] ??
          null
        );
      }),
    }),
    communication_provider_acceptances: {
      create: jest.fn(async (args: { data: Row }) => {
        await tick();
        acceptances.push(args.data);
        return args.data;
      }),
      aggregate: jest.fn(async () => {
        await tick();
        return {
          _sum: {
            segments: acceptances.reduce(
              (n, row) => n + (row.segments as number),
              0,
            ),
          },
        };
      }),
    },
    audit_logs: {
      findFirst: jest.fn(async (args: { where: Row }) => {
        await tick();
        return audit.find((row) => matches(row, args.where)) ?? null;
      }),
      create: jest.fn(async (args: { data: Row }) => {
        await tick();
        if (failNext.audit) throw new Error('audit write refused');
        audit.push(args.data);
        return args.data;
      }),
      createMany: jest.fn(async (args: { data: Row[] }) => {
        await tick();
        audit.push(...args.data);
        return { count: args.data.length };
      }),
    },
    $queryRaw: jest.fn(async (arg: unknown) => {
      await tick();
      return rawQuery(arg);
    }),
  };

  base.$transaction = jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
    let release: () => void = () => undefined;
    let held = false;
    const tx: Record<string, unknown> = {
      ...base,
      $queryRaw: jest.fn(async (arg: unknown) => {
        const text = Array.isArray(arg)
          ? (arg as string[]).join(' ')
          : ((arg as { sql?: string }).sql ?? '');
        if (
          text.includes('FOR UPDATE') &&
          text.includes('communication_sms_budget_policies') &&
          !held
        ) {
          const previous = lockTail;
          lockTail = new Promise<void>((resolve) => (release = resolve));
          held = true;
          await previous;
        }
        return rawQuery(arg);
      }),
    };
    try {
      return await fn(tx);
    } finally {
      release();
    }
  });

  return {
    prisma: base,
    outbox,
    audit,
    acceptances,
    blocks,
    links,
    guardians,
    students,
    consents,
    parentalConsents,
    preferences,
    budgets,
    quietHours,
    entitlement,
    failNext,
  };
}
