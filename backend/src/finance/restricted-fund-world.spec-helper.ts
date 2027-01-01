/**
 * The restricted fund routes over HTTP, for the feature 48 specs: every
 * controller FinanceModule mounts under finance/fund-allocations and
 * finance/restricted-funds, the stored grant guard, release guard, step-up guard, grant source and idempotency
 * interceptor, against stored rows. Stand-ins, all named:
 * - the identity step (SupabaseGuard) supplies the session only;
 * - the test profile enables only the fund flag; no release profile changes;
 * - the database is in memory; a row lock is modelled for FOR UPDATE only.
 */
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { MODULE_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { AlumniOecAudit } from '../alumni/alumni-onboarding-events-contribution.helper';
import { AuditService } from '../audit/audit.service';
import { ALUMNI_OEC_PROVIDERS } from '../alumni/alumni-oec.providers';
import {
  ALUMNI_OEC_FLAG_READER,
  type AlumniOecFlag,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import { SupabaseGuard } from '../auth/supabase.guard';

import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { requestSnapshotPrisma } from '../common/testing/request-snapshot-prisma.spec-helper';
import { idempotencyStore } from '../identity/identity-invitation-pipeline.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceModule } from './finance.module';
import { AlumniContributionLinkableController } from '../alumni/alumni-contribution-linkable.controller';
import { AlumniContributionFinanceLinkController } from '../alumni/alumni-contribution-finance-link.controller';
import { FinanceRefundsController } from './finance-refunds.controller';
import { FinanceRefundsWorkflowController } from './finance-refunds-workflow.controller';
import {
  LEGACY_REFUND_CAPABILITY,
  LegacyRefundDelegationService,
} from './legacy-refund-delegation.service';
import { RefundsService } from './refunds.service';
import { FinanceRefundsLedgerService } from '../finance-adjustments/finance-refunds-ledger.service';
import { RestrictedFundsService } from './restricted-funds.service';
import { ledgerStore } from '../finance-collection/ledger/ledger.spec-helper';

export const TENANT = '00000000-0000-4000-8000-00000000000a';
export const OTHER_TENANT = '00000000-0000-4000-8000-00000000000b';
export const SCHOOL = '00000000-0000-4000-8000-0000000000c1';
export const SIBLING = '00000000-0000-4000-8000-0000000000c2';
export const PERSON = '00000000-0000-4000-8000-0000000000d1';
export const OTHER_PERSON = '00000000-0000-4000-8000-0000000000d2';
export const FUND = '00000000-0000-4000-8000-0000000000e1';
export const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

export type Row = Record<string, unknown>;

const operators: Record<string, (value: unknown, bound: unknown) => boolean> = {
  in: (value, bound) => (bound as unknown[]).includes(value),
  notIn: (value, bound) => !(bound as unknown[]).includes(value),
  has: (value, bound) => (value as unknown[]).includes(bound),
  isEmpty: (value, bound) => ((value as unknown[]).length === 0) === bound,
  lte: (value, bound) => (value as Date) <= (bound as Date),
  gt: (value, bound) =>
    value !== null && (value as string | Date) > (bound as string | Date),
  not: (value, bound) => value !== bound,
  is: (value, bound) => value !== null && matches(value as Row, bound as Row),
};

/** Applies the filters sent; an unknown operator fails the test. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return (condition as Row[]).every((part) => matches(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    if (key === 'NOT') return !matches(row, condition as Row);
    const value = row[key] ?? null;
    if (condition === null || typeof condition !== 'object')
      return value === condition;
    return Object.entries(condition).every(([operator, bound]) => {
      const holds = operators[operator];
      if (!holds) throw new Error(`unmodelled operator ${operator}`);
      return holds(value, bound);
    });
  });
}

const tick = () => new Promise<void>((done) => setImmediate(done));

function table(rows: Row[]) {
  const found = (where: Row = {}) => rows.filter((row) => matches(row, where));
  return {
    findMany: async (query: {
      where?: Row;
      take?: number;
      orderBy?: { id?: 'asc' };
    }) => {
      await tick();
      const out = found(query.where);
      if (query.orderBy?.id)
        out.sort((a, b) => String(a.id).localeCompare(String(b.id)));
      return out.slice(0, query.take);
    },
    findFirst: async (query: { where?: Row }) => {
      await tick();
      return found(query.where)[0] ?? null;
    },
    groupBy: async (query: { by: string[]; where: Row; _sum: Row }) => {
      await tick();
      const field = Object.keys(query._sum)[0];
      const groups = new Map<string, Row[]>();
      for (const row of found(query.where)) {
        const key = JSON.stringify(query.by.map((column) => row[column]));
        groups.set(key, [...(groups.get(key) ?? []), row]);
      }
      return [...groups.values()].map((group) => ({
        ...Object.fromEntries(query.by.map((c) => [c, group[0][c]])),
        _sum: { [field]: sum(group, field) },
      }));
    },
    aggregate: async (query: { where: Row; _sum: Row }) => {
      await tick();
      const field = Object.keys(query._sum)[0];
      return { _sum: { [field]: sum(found(query.where), field) } };
    },
    updateMany: async (query: { where: Row; data: Row }) => {
      await tick();
      const hit = found(query.where);
      for (const row of hit)
        for (const [key, value] of Object.entries(query.data))
          row[key] =
            value && typeof value === 'object' && 'increment' in value
              ? (row[key] as number) + (value.increment as number)
              : value;
      return { count: hit.length };
    },
    create: async ({ data }: { data: Row }) => {
      await tick();
      const row = {
        id: id(900 + rows.length),
        created_at: new Date('2026-12-31T00:00:00Z'),
        corrects_id: null,
        approved_by: null,
        approved_at: null,
        closed_at: null,
        version: 1,
        ...data,
      };
      rows.push(row);
      return row;
    },
  };
}

function sum(rows: Row[], field: string) {
  if (!rows.length) return null;
  if (typeof rows[0][field] === 'bigint')
    return rows.reduce((total, row) => total + (row[field] as bigint), 0n);
  return rows.reduce(
    (total, row) => total.plus(row[field] as Prisma.Decimal),
    new Prisma.Decimal(0),
  );
}

const hoursFromNow = (hours: number) =>
  new Date(Date.now() + hours * 3_600_000);

export const grant = (grantId: string, overrides: Row): Row => ({
  id: grantId,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: PERSON,
  role: null,
  operations: [],
  purposes: [],
  mfa_condition: 'NONE',
  delegable: false,
  status: 'ACTIVE',
  effective_from: hoursFromNow(-1),
  effective_to: hoursFromNow(1),
  ...overrides,
});
export const staff = grant('staff', { role: 'finance_approver' });
export const named = (capability: string, overrides: Row = {}) =>
  grant(`named-${capability}`, { operations: [capability], ...overrides });
export const HOLDER = [staff, named('finance.fund.allocate')];

export interface Gift {
  n: number;
  amount: string;
  currency?: string;
  school?: string;
  tenant?: string;
  status?: string;
  state?: string;
  deleted?: boolean;
}
export const payment = (gift: Gift): Row => ({
  student_id: id(13),
  id: id(100 + gift.n),
  tenant_id: gift.tenant ?? TENANT,
  organization_id: gift.school ?? SCHOOL,
  receipt_number: `RCP-${gift.n}`,
  payment_method: 'cash',
  payment_date: new Date('2026-12-01T00:00:00Z'),
  amount: new Prisma.Decimal(gift.amount),
  currency: gift.currency ?? 'KES',
  status: gift.status ?? 'completed',
  deleted_at: gift.deleted ? new Date() : null,
});
export const family = (gift: Gift): Row => ({
  id: id(200 + gift.n),
  tenant_id: gift.tenant ?? TENANT,
  leaf_organization_id: gift.school ?? SCHOOL,
  family: 'finance',
  state: gift.state ?? 'RECEIVED_SETTLED',
  finance_settlement_id: id(100 + gift.n),
});
export const allocated = (n: number, amountMinor: bigint): Row => ({
  created_at: new Date('2026-12-01'),
  id: id(300 + n),
  tenant_id: TENANT,
  organization_id: SCHOOL,
  settlement_id: id(100 + n),
  fund_id: FUND,
  currency: 'KES',
  amount_minor: amountMinor,
  corrects_id: null,
  intent_id: `seed-intent-${n}`,
});

export interface World {
  gifts?: Gift[];
  grants?: Row[];
  allocations?: Row[];
  refunds?: Row[];
  reversals?: Row[];
  fundCurrency?: string;
  impersonated?: boolean;
  noRoleLabel?: boolean;
  /** False: this session has proved no second factor. */
  factor?: boolean;
  funds?: Row[];
  linkGift?: boolean;
  linkedLedger?: boolean;
  /** Mounts the finance refund routes; PERSON is a bursar and OTHER_PERSON a principal. */
  refundRoutes?: boolean;
  atTransaction?: () => void;
}

export async function appOver(world: World) {
  const gifts = world.gifts ?? [{ n: 1, amount: '1000.00' }];
  const allocations = [...(world.allocations ?? [])];
  const locks = new Map<string, Promise<void>>();
  const statements: string[] = [];
  const funds = [...(world.funds ?? [fund({ currency: world.fundCurrency })])];
  const idempotency = idempotencyStore();
  const session = {
    expired: false,
    factor: world.factor !== false,
    person: PERSON,
  };
  const ledger = ledgerStore();
  if (world.linkedLedger)
    ledger.seedSettlement({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      source_payment_id: id(101),
      amount: '1000.00',
      student_id: id(13),
      created_at: new Date('2026-12-01'),
    });
  const models = {
    ...ledger.tx,
    access_grants: table(world.grants ?? HOLDER),
    access_grant_revocations: table([]),
    organizations: table(
      [SCHOOL, SIBLING].map((school) => ({
        id: school,
        tenant_id: TENANT,
        type: 'school',
        is_active: true,
        archived_at: null,
        parent_organization_id: null,
        schools: { tenant_id: TENANT, is_active: true },
      })),
    ),
    profiles: {
      ...table([
        { id: PERSON, tenant_id: TENANT, status: null, archived_at: null },
        {
          id: OTHER_PERSON,
          tenant_id: TENANT,
          status: null,
          archived_at: null,
        },
      ]),
      findUnique: () =>
        Promise.resolve({
          tenant_id: TENANT,
          organization_id: null,
          status: 'active',
          updated_at: null,
          must_change_password: false,
        }),
    },
    user_roles: table(
      [
        ...(world.noRoleLabel !== false ? [] : [PERSON]),
        ...(world.refundRoutes ? [PERSON, OTHER_PERSON] : []),
      ].map((user_id) => ({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        user_id,
        role: user_id === OTHER_PERSON ? 'principal' : 'bursar',
      })),
    ),
    payments: table(gifts.map(payment)),
    alumni_contribution_families: table(
      world.linkGift ? [] : gifts.map(family),
    ),
    tenants: {
      findUnique: () =>
        Promise.resolve({
          status: 'active',
          is_active: true,
          subscription_status: 'active',
          timezone: 'Africa/Nairobi',
        }),
    },
    alumni: table([
      {
        id: id(11),
        student_id: id(13),
        tenant_id: TENANT,
        organization_id: SCHOOL,
        status: 'active',
        students: { tenant_id: TENANT, organization_id: SCHOOL },
      },
    ]),
    alumni_identity_bindings: table([
      {
        id: id(12),
        student_id: id(13),
        tenant_id: TENANT,
        organization_id: SCHOOL,
        version: 1,
        principal_id: id(14),
        alumni_profile_id: null,
      },
    ]),
    alumni_contribution_instants: table([]),
    alumni_fund_allocations: table(allocations),
    refunds: table(world.refunds ?? []),
    payment_reversals: table(world.reversals ?? []),
    restricted_funds: table(funds),
    idempotency_keys: idempotency.prisma.idempotency_keys,
  };
  /** The one read of this session's second factor (FR-014 snapshot). */
  const factorRead = (query: Prisma.Sql) =>
    Promise.resolve(
      query.text.includes('not_after')
        ? [{ not_after: null }]
        : session.factor &&
            !(session.expired && query.text.includes("interval '15 minutes'"))
          ? [
              {
                factor_id: 'factor',
                elevated_at: new Date(),
                principal_epoch: 0,
                has_verified_factor: true,
              },
            ]
          : [],
    );
  const base = requestSnapshotPrisma(TENANT, {
    ...models,
    $queryRaw: factorRead,
  });
  /** A row lock is held until its transaction ends, as in PostgreSQL. */
  const $transaction = async (work: (tx: unknown) => Promise<unknown>) => {
    const held: Array<() => void> = [];
    const $queryRaw = async (
      sql: TemplateStringsArray | Prisma.Sql,
      ...values: string[]
    ) => {
      if ('strings' in sql) values = sql.values.map(String);
      const text = ('strings' in sql ? sql.strings : sql)
        .join('?')
        .replace(/\s+/g, ' ')
        .trim();
      statements.push(`${text} | ${values.join(',')}`);
      if (text.includes('auth.') && 'strings' in sql) return factorRead(sql);
      if (!text.includes('FOR UPDATE') && !text.includes('advisory_xact_lock'))
        return [{ id: values[0] }];
      const before = locks.get(values[0]);
      let release = () => {};
      locks.set(values[0], new Promise<void>((done) => (release = done)));
      held.push(release);
      await before;
      return [{ id: values[0] }];
    };
    try {
      world.atTransaction?.();
      return await work({ ...base, $queryRaw, $executeRaw: $queryRaw });
    } finally {
      held.forEach((release) => release());
    }
  };
  const prisma = { ...base, $transaction };
  const controllers = (
    Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, FinanceModule) as Array<
      new (...args: never[]) => unknown
    >
  ).filter((controller) =>
    String(Reflect.getMetadata(PATH_METADATA, controller)).match(
      /^finance\/(fund-allocations|restricted-funds)/,
    ),
  );
  controllers.push(
    AlumniContributionFinanceLinkController,
    AlumniContributionLinkableController,
  );
  if (world.refundRoutes)
    controllers.push(
      FinanceRefundsController,
      FinanceRefundsWorkflowController,
    );
  const moduleRef = await Test.createTestingModule({
    controllers,
    providers: [
      ...ALUMNI_OEC_PROVIDERS,
      {
        provide: AuditService,
        useValue: { logAwait: () => Promise.resolve() },
      },
      { provide: PrismaService, useValue: prisma },
      { provide: AlumniOecAudit, useExisting: AuditService },
      RestrictedFundsService,
      ...(world.refundRoutes
        ? [
            FinanceRefundsLedgerService,
            LegacyRefundDelegationService,
            { provide: RefundsService, useValue: {} },
            {
              provide: LEGACY_REFUND_CAPABILITY,
              useValue: { organizationsWith: () => Promise.resolve([SCHOOL]) },
            },
          ]
        : []),
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
    ],
  })
    .overrideProvider(ALUMNI_OEC_FLAG_READER)
    .useValue({
      isEnabled: (flag: AlumniOecFlag) => flag === 'alumni.fundalloc.enabled',
    })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: Row }>().user = {
          sub: session.person,
          tenant_id: TENANT,
          sessionId: 'session-1',
          ...(world.impersonated && { impersonationSessionId: 'session' }),
        };
        return true;
      },
    })
    .compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return {
    app,
    adjustments: ledger.tx.ledger_adjustments.rows,
    allocations,
    statements,
    funds,
    session,
    prisma: app.get(PrismaService),
    audit: app.get(AuditService),
  };
}

export const fund = (over: Row = {}): Row => ({
  id: FUND,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  status: 'ACTIVE',
  purpose_ref: 'purpose-a',
  version: 1,
  created_by: null,
  approved_by: null,
  approved_at: null,
  closed_at: null,
  ...over,
  currency: over.currency ?? 'KES',
});

export const server = (app: INestApplication) =>
  request(app.getHttpServer() as never);

export const ask = (amountMinor: string, over: Row = {}) => ({
  intent_id: `intent-${amountMinor}-${typeof over.tag === 'string' ? over.tag : 'a'}`,
  organization_id: SCHOOL,
  settlement_id: id(101),
  contribution_family_id: id(201),
  fund_id: FUND,
  fund_version: '1',
  purpose_ref: 'purpose-a',
  currency: (over.currency as string) ?? 'KES',
  amount_minor: amountMinor,
});
