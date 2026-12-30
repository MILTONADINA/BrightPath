import { createHmac, randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { FinanceCollectionCapabilityService } from '../finance-collection-capability.service';
import type {
  ProviderInitiationOutcome,
  ProviderInitiationRequest,
} from './provider-adapter.interface';
import { ProviderAdapterRegistry } from './provider-adapter.registry';
import type { ProviderOperationAdmission } from './provider-admission.register';
import { ProviderAdmissionService } from './provider-admission.service';
import { ProviderCallbackService } from './provider-callback.service';
import { ProviderIntentService } from './provider-intent.service';
import {
  SANDBOX_SIGNATURE_HEADER,
  SANDBOX_TIMESTAMP_HEADER,
  SandboxProviderAdapter,
} from './provider-sandbox.adapter';
import { ProviderSettlementService } from './provider-settlement.service';

/**
 * Shared in-memory harness for the row-named provider specs. It models only
 * the Prisma surface these services use, enforces the unique constraints of
 * the migration, and wires the sandbox adapter (no network, no live key).
 */
export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const SIBLING = '33333333-3333-4333-8333-333333333333';
export const INVOICE = '44444444-4444-4444-8444-444444444444';
export const STUDENT = '55555555-5555-4555-8555-555555555555';
export const ACTOR = '66666666-6666-4666-8666-666666666666';
export const OPERATION = 'sandbox.ke.collect.v1';
export const ACCOUNT = 'acct-sandbox-001';
export const SIGNING_KEY = Buffer.from('sandbox-only-test-key');

type Row = Record<string, unknown>;

export function admission(
  over: Partial<ProviderOperationAdmission> = {},
): ProviderOperationAdmission {
  return {
    catalogue_operation_id: OPERATION,
    kind: 'inbound_collection',
    country: 'KE',
    currency: 'KES',
    product: 'sandbox-collect',
    version: '2026-01',
    merchant_account_ref: ACCOUNT,
    mode: 'sandbox',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    adapter_id: 'sandbox',
    credential_custody_ref: 'custody-sandbox',
    approval_ref: 'approval-sandbox-test',
    runbook_ref: 'runbook-sandbox',
    alert_ref: 'alert-sandbox',
    disabled: false,
    ...over,
  };
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND' || key === 'OR') return true; // relation filters (invoices)
    const value = row[key];
    if (cond === null) return value === null || value === undefined;
    if (
      cond &&
      typeof cond === 'object' &&
      !(cond instanceof Date) &&
      !(cond instanceof Prisma.Decimal)
    ) {
      const c = cond as { in?: unknown[]; not?: unknown };
      if (c.in) return c.in.includes(value);
      if ('not' in c) return c.not === null ? value != null : value !== c.not;
      return true; // nested relation filter
    }
    return value === cond;
  });
}

const UNIQUES: Record<string, string[][]> = {
  provider_intents: [
    ['tenant_id', 'intent_id'],
    ['tenant_id', 'effect_id'],
    ['tenant_id', 'idempotency_key'],
  ],
  provider_evidence: [['provider_account_ref', 'provider_event_id']],
  provider_settlements: [['tenant_id', 'provider_intent_id'], ['evidence_id']],
};

function table(name: string, rows: Row[]) {
  const apply = (row: Row, data: Row) => {
    for (const [k, v] of Object.entries(data)) {
      if (v && typeof v === 'object' && 'increment' in (v as Row)) {
        row[k] = (row[k] as number) + (v as { increment: number }).increment;
      } else row[k] = v;
    }
  };
  return {
    rows,
    findFirst: jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(rows.find((r) => matches(r, where)) ?? null),
    ),
    create: jest.fn(({ data }: { data: Row }) => {
      for (const cols of UNIQUES[name] ?? []) {
        if (
          rows.some((r) =>
            cols.every((c) => r[c] === data[c] && data[c] != null),
          )
        ) {
          return Promise.reject(
            new Prisma.PrismaClientKnownRequestError('duplicate', {
              code: 'P2002',
              clientVersion: 'test',
            }),
          );
        }
      }
      const row: Row = {
        id: randomUUID(),
        version: 1,
        dispatched_at: null,
        provider_reference: null,
        evidence_conflict: null,
        provider_intent_id: null,
        recognized_at: new Date(),
        ...data,
      };
      rows.push(row);
      return Promise.resolve(row);
    }),
    updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
      const hit = rows.filter((r) => matches(r, where));
      hit.forEach((r) => apply(r, data));
      return Promise.resolve({ count: hit.length });
    }),
    count: jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(rows.filter((r) => matches(r, where)).length),
    ),
    aggregate: jest.fn(({ where, _sum }: { where: Row; _sum: Row }) => {
      const field = Object.keys(_sum)[0];
      const hit = rows.filter((r) => matches(r, where));
      const total = hit.reduce<Prisma.Decimal | null>(
        (acc, r) =>
          (acc ?? new Prisma.Decimal(0)).plus(r[field] as Prisma.Decimal),
        null,
      );
      return Promise.resolve({ _sum: { [field]: total } });
    }),
  };
}

export interface HarnessOptions {
  register?: ProviderOperationAdmission[];
  rowsActive?: boolean;
  grantedSchools?: string[];
  script?: (
    req: ProviderInitiationRequest,
  ) => Promise<ProviderInitiationOutcome>;
  invoice?: Partial<Row>;
}

export function harness(opts: HarnessOptions = {}) {
  let queue: Promise<unknown> = Promise.resolve();
  const db = {
    provider_intents: table('provider_intents', []),
    provider_evidence: table('provider_evidence', []),
    provider_settlements: table('provider_settlements', []),
    finance_waivers: table('finance_waivers', []),
    ledger_allocations: table('ledger_allocations', []),
    ledger_adjustments: table('ledger_adjustments', []),
    aid_credits: { groupBy: jest.fn(() => Promise.resolve([])) },
    audit_logs: table('audit_logs', []),
    invoices: table('invoices', [
      {
        id: INVOICE,
        tenant_id: TENANT,
        deleted_at: null,
        student_id: STUDENT,
        total_amount: new Prisma.Decimal('1500.00'),
        amount_paid: new Prisma.Decimal('0.00'),
        currency: 'KES',
        status: 'sent',
        students: { organization_id: SCHOOL },
        ...opts.invoice,
      },
    ]),
    $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
    // Serialised like the tenant finance writer lock: one transaction at a time.
    $transaction: jest.fn(
      (fn: (tx: unknown) => Promise<unknown>): Promise<unknown> => {
        const run: Promise<unknown> = queue.then(() => fn(db));
        queue = run.catch(() => undefined);
        return run;
      },
    ),
  };
  const script: (
    req: ProviderInitiationRequest,
  ) => Promise<ProviderInitiationOutcome> =
    opts.script ??
    (() =>
      Promise.resolve<ProviderInitiationOutcome>({
        kind: 'accepted',
        provider_reference: 'prov-ref-1',
      }));
  const initiateSpy = jest.fn(script);
  const adapter = new SandboxProviderAdapter(
    'sandbox',
    SIGNING_KEY,
    initiateSpy,
  );
  const registry = new ProviderAdapterRegistry([adapter]);
  const admissions = new ProviderAdmissionService(
    registry,
    opts.register ?? [admission()],
    () => opts.rowsActive ?? true,
  );
  const capability = {
    organizationsWith: jest.fn(() =>
      Promise.resolve(opts.grantedSchools ?? [SCHOOL]),
    ),
  } as unknown as FinanceCollectionCapabilityService;
  const prisma = db as unknown as PrismaService;
  return {
    db,
    adapter,
    initiateSpy,
    admissions,
    capability,
    intents: new ProviderIntentService(prisma, admissions, capability),
    callbacks: new ProviderCallbackService(prisma, admissions),
    settlements: new ProviderSettlementService(prisma, admissions),
    scope: { tenantWide: false, organizationIds: [SCHOOL] },
  };
}

/** Sign a sandbox callback body exactly as the sandbox provider would. */
export function signedCallback(body: Row, key: Buffer = SIGNING_KEY) {
  const raw = Buffer.from(JSON.stringify(body));
  const ts = String(Math.floor(Date.now() / 1000));
  const sig = createHmac('sha256', key)
    .update(Buffer.concat([Buffer.from(`${ts}.`), raw]))
    .digest('hex');
  return {
    raw,
    headers: {
      [SANDBOX_SIGNATURE_HEADER]: sig,
      [SANDBOX_TIMESTAMP_HEADER]: ts,
    },
  };
}

export function successEvent(effectId: string, over: Row = {}) {
  return {
    event_id: `evt-${randomUUID()}`,
    account_ref: ACCOUNT,
    merchant_reference: effectId,
    provider_reference: 'prov-ref-1',
    status: 'succeeded',
    amount: '1500.00',
    currency: 'KES',
    ...over,
  };
}

export const intentDto = (intentId: string = randomUUID()) => ({
  intent_id: intentId,
  catalogue_operation_id: OPERATION,
  invoice_id: INVOICE,
});
