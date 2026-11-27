/**
 * FR-009 (BP-BLUEPRINT-0450-MANDATE-001, -PAYOUT-001, -PROMPT-001,
 * -TOKENIZE-001) and SC-002: for EVERY one of the four separated operations a
 * wrong provider, account, tenant, school, environment, country or currency,
 * an expired, not-yet-valid or revoked authority, and a collection-only
 * configuration deny the operation BEFORE effect.
 *
 * The matrix runs at two layers from one table:
 *   1. the pure admission verdict (admitProviderOperation), exact reason;
 *   2. the real route path (ProviderMoneyMessagesIdentityController ->
 *      service -> submitProviderOperation) over the in-memory store and the
 *      FixtureProvider, asserting the registered code and status from
 *      OPERATION_DENIALS, zero provider calls, zero intent/effect/record rows
 *      and one payload-free denial audit fact.
 *
 * A positive control per operation proves the matrix is not vacuous: the
 * unchanged baseline request IS admitted.
 */
import { Prisma } from '@prisma/client';
import type { HttpException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from '../common/encryption.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ERROR_STATUS_MAP, ErrorCode } from '../common/errors/error-codes';
import {
  FixtureProvider,
  approvingFixtureEntitlements,
} from '../common/fixtures/provider-operation-fixture-provider';
import {
  type ProviderOperationFakePrisma,
  createProviderOperationFakePrisma,
} from '../common/fixtures/provider-operation-fake-prisma';
import type { ProviderOperationGrantTable } from '../common/capabilities/provider-money-messages-identity.capabilities';
import {
  type MoneyOperation,
  type OperationDenialReason,
  type ProviderOperationDecisionFacts,
  type ProviderOperationRequest,
  type SeparatedOperation,
  OPERATION_DENIALS,
  SEPARATED_OPERATIONS,
  admitProviderOperation,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import { ProviderMoneyMessagesIdentityService } from './provider-money-messages-identity.service';
import { ProviderMoneyMessagesIdentityController } from './provider-money-messages-identity.controller';

const T = 'a9a9a9a9-a9a9-4a9a-8a9a-a9a9a9a9a9a9';
const OTHER_T = 'b9b9b9b9-b9b9-4b9b-8b9b-b9b9b9b9b9b9';
const S = 'c9c9c9c9-c9c9-4c9c-8c9c-c9c9c9c9c9c9';
const OTHER_S = 'd9d9d9d9-d9d9-4d9d-8d9d-d9d9d9d9d9d9';
const PAYER = 'e9e9e9e9-e9e9-4e9e-8e9e-e9e9e9e9e9e9';
const ACTOR = 'f9f9f9f9-f9f9-4f9f-8f9f-f9f9f9f9f9f9';
const NOW = new Date();

/** Test-only grants: every create capability, so only admission can deny. */
const GRANTS: ProviderOperationGrantTable = {
  'finance.mandate.create': ['finance'],
  'finance.payout.create': ['finance'],
  'finance.prompt.send': ['finance'],
  'finance.tokenize.start': ['finance'],
};

/** OPERATION_DENIALS working labels -> registered DOMAIN.CATEGORY.SPECIFIC codes. */
const REGISTERED_CODE: Readonly<Record<string, ErrorCode>> = {
  OPERATION_NOT_ADMITTED: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
  PROVIDER_ACCOUNT_MISMATCH: ErrorCode.PROVIDER_ACCOUNT_MISMATCH,
  AUTHORITY_STALE: ErrorCode.PROVIDER_AUTHORITY_STALE,
};

let seq = 0;
const uuid = (): string => {
  seq += 1;
  return `09090909-0909-4909-8909-${seq.toString(16).padStart(12, '0')}`;
};

const BASE_DECISION = (operation: MoneyOperation): Record<string, unknown> => ({
  tenant_id: T,
  organization_id: S,
  family: 'MONEY',
  operation,
  provider: 'fixture',
  product_version: 'fixture-1',
  account_ref: 'acct-1',
  environment: 'SANDBOX',
  country: 'KE',
  // TOKENIZE carries no amount, so its decisions are currency-free.
  currency: operation === 'TOKENIZE' ? null : 'KES',
  evidence_digest: 'fixture',
  valid_from: new Date(NOW.getTime() - 86_400_000),
  valid_to: new Date(NOW.getTime() + 86_400_000),
  revoked_at: null,
});

/** Request-side change, expressed once for both layers. */
interface RequestChange {
  tenantId?: string;
  organizationId?: string;
  provider?: string;
  accountRef?: string;
  environment?: 'SANDBOX' | 'LIVE';
  country?: string;
  currency?: string;
}

interface MatrixCase {
  label: string;
  /** Exact verdict of the pure admission function. */
  reason: OperationDenialReason;
  /**
   * Reason recorded on the route path when it differs: decisions are read
   * with tenant AND school predicates, so another tenant's or school's
   * decision is never even loaded and the route sees "not admitted". Both
   * reasons share one registered code and status in OPERATION_DENIALS.
   */
  routeReason?: OperationDenialReason;
  /** Operations the case does not apply to (TOKENIZE has no currency). */
  notFor?: SeparatedOperation[];
  request?: RequestChange;
  decision?: Record<string, unknown>;
  /** Operations admitted on record; default: exactly the requested one. */
  enabled?: MoneyOperation[];
}

const PAST = new Date(NOW.getTime() - 3_600_000);

const MATRIX: readonly MatrixCase[] = [
  {
    label: 'wrong provider',
    reason: 'provider_account_mismatch',
    request: { provider: 'other-psp' },
  },
  {
    label: 'wrong account',
    reason: 'provider_account_mismatch',
    request: { accountRef: 'acct-9' },
  },
  {
    label: 'other tenant',
    reason: 'scope_mismatch',
    routeReason: 'operation_not_admitted',
    request: { tenantId: OTHER_T },
  },
  {
    label: 'other school',
    reason: 'scope_mismatch',
    routeReason: 'operation_not_admitted',
    request: { organizationId: OTHER_S },
  },
  {
    label: 'wrong environment',
    reason: 'environment_mismatch',
    request: { environment: 'LIVE' },
  },
  {
    label: 'wrong country',
    reason: 'country_mismatch',
    request: { country: 'UG' },
  },
  {
    label: 'wrong currency',
    reason: 'currency_mismatch',
    notFor: ['TOKENIZE'],
    request: { currency: 'UGX' },
  },
  {
    label: 'expired authority',
    reason: 'authority_stale',
    decision: { valid_to: PAST },
  },
  {
    label: 'not-yet-valid authority',
    reason: 'authority_stale',
    decision: { valid_from: new Date(NOW.getTime() + 3_600_000) },
  },
  {
    label: 'revoked authority',
    reason: 'authority_revoked',
    decision: { revoked_at: PAST },
  },
  {
    label: 'unreadable validity bound (Invalid Date fails closed)',
    reason: 'authority_stale',
    decision: { valid_to: new Date('not-a-date') },
  },
  {
    label: 'collection-only configuration',
    reason: 'operation_not_admitted',
    enabled: ['COLLECTION'],
  },
  {
    label: 'collection and refund configuration',
    reason: 'operation_not_admitted',
    enabled: ['COLLECTION', 'REFUND'],
  },
];

// ------------------------------------------------------------------ layer 1

function factsOf(
  id: string,
  row: Record<string, unknown>,
): ProviderOperationDecisionFacts {
  return {
    id,
    tenantId: row.tenant_id as string,
    organizationId: row.organization_id as string,
    family: 'MONEY',
    operation: row.operation as string,
    provider: row.provider as string,
    accountRef: row.account_ref as string,
    environment: row.environment as 'SANDBOX' | 'LIVE',
    country: row.country as string,
    currency: row.currency as string | null,
    validFrom: row.valid_from as Date,
    validTo: row.valid_to as Date,
    revokedAt: row.revoked_at as Date | null,
  };
}

function pureRequest(
  op: SeparatedOperation,
  change: RequestChange = {},
): ProviderOperationRequest {
  return {
    key: { family: 'MONEY', operation: op },
    tenantId: change.tenantId ?? T,
    organizationId: change.organizationId ?? S,
    provider: change.provider ?? 'fixture',
    accountRef: change.accountRef ?? 'acct-1',
    environment: change.environment ?? 'SANDBOX',
    country: change.country ?? 'KE',
    currency: op === 'TOKENIZE' ? null : (change.currency ?? 'KES'),
  };
}

function pureDecisions(
  op: SeparatedOperation,
  c: MatrixCase,
): ProviderOperationDecisionFacts[] {
  return (c.enabled ?? [op]).map((enabled, i) =>
    factsOf(`dec-${enabled}-${i}`, {
      ...BASE_DECISION(enabled),
      ...(c.decision ?? {}),
    }),
  );
}

// ------------------------------------------------------------------ layer 2

/**
 * Feature 75 FR-014: a PROMPT collects a payable invoice of the baseline
 * tenant and school in KES; only the baseline request can reserve it.
 */
const PROMPT_INVOICE = 'd9d9d9d9-d9d9-4d9d-8d9d-d9d9d9d9d9d9';

function setup(op: SeparatedOperation, c: MatrixCase) {
  const db = createProviderOperationFakePrisma();
  db.invoices.rows.push({
    id: PROMPT_INVOICE,
    tenant_id: T,
    organization_id: S,
    total_amount: new Prisma.Decimal('5000.00'),
    amount_paid: new Prisma.Decimal('0.00'),
    currency: 'KES',
    status: 'pending',
    deleted_at: null,
  });
  for (const enabled of c.enabled ?? [op]) {
    db.provider_operation_decisions.rows.push({
      id: `dec-${enabled}-${uuid()}`,
      ...BASE_DECISION(enabled),
      ...(c.decision ?? {}),
    });
  }
  const fixture = new FixtureProvider({
    MANDATE: 'SUCCEEDED',
    PROMPT: 'ACCEPTED',
    TOKENIZE: 'SUCCEEDED',
  });
  const encryption = {
    encrypt: (v: string) => `ciphertext:${v.length}`,
  } as unknown as EncryptionService;
  const service = new ProviderMoneyMessagesIdentityService(
    db as unknown as PrismaService,
    encryption,
    fixture,
    GRANTS,
    approvingFixtureEntitlements(),
  );
  return {
    db,
    fixture,
    controller: new ProviderMoneyMessagesIdentityController(service),
  };
}

const requestOf = (tenantId: string): RoleScopedRequest =>
  ({
    user: { sub: ACTOR, tenant_id: tenantId },
    tenantId,
    roleRows: [{ role: 'finance', organization_id: null }],
    organizationScope: { tenantWide: true, organizationIds: [] },
  }) as unknown as RoleScopedRequest;

function callRoute(
  controller: ProviderMoneyMessagesIdentityController,
  op: SeparatedOperation,
  change: RequestChange = {},
) {
  const req = requestOf(change.tenantId ?? T);
  const base = {
    intent_id: uuid(),
    organization_id: change.organizationId ?? S,
    provider: change.provider ?? 'fixture',
    account_ref: change.accountRef ?? 'acct-1',
    environment: change.environment ?? ('SANDBOX' as const),
    country: change.country ?? 'KE',
  };
  const money = { amount_minor: '125000', currency: change.currency ?? 'KES' };
  switch (op) {
    case 'MANDATE':
      return controller.createMandate(req, {
        ...base,
        ...money,
        payer_id: PAYER,
      });
    case 'PAYOUT':
      return controller.createPayout(req, {
        ...base,
        ...money,
        recipient_ref: 'rcpt-1',
      });
    case 'PROMPT':
      return controller.createPrompt(req, {
        ...base,
        ...money,
        payer_id: PAYER,
        obligation_ref: PROMPT_INVOICE,
      });
    case 'TOKENIZE':
      return controller.startTokenization(req, { ...base, payer_id: PAYER });
  }
}

function expectNothingWritten(
  db: ProviderOperationFakePrisma,
  fixture: FixtureProvider,
): void {
  expect(fixture.calls).toHaveLength(0);
  expect(db.operation_intents.rows).toHaveLength(0);
  expect(db.operation_effects.rows).toHaveLength(0);
  expect(db.operation_effect_transitions.rows).toHaveLength(0);
  expect(db.mandates.rows).toHaveLength(0);
  expect(db.payouts.rows).toHaveLength(0);
  expect(db.payment_methods_tokens.rows).toHaveLength(0);
}

const rows: Array<[SeparatedOperation, string, MatrixCase]> =
  SEPARATED_OPERATIONS.flatMap((op) =>
    MATRIX.filter((c) => !(c.notFor ?? []).includes(op)).map(
      (c) => [op, c.label, c] as [SeparatedOperation, string, MatrixCase],
    ),
  );

describe('FR-009 (BP-BLUEPRINT-0450-MANDATE-001, BP-BLUEPRINT-0450-PAYOUT-001) negative matrix: every separated operation denies before effect', () => {
  it('covers all four operations and every required dimension', () => {
    expect([...SEPARATED_OPERATIONS].sort()).toEqual([
      'MANDATE',
      'PAYOUT',
      'PROMPT',
      'TOKENIZE',
    ]);
    const labels = MATRIX.map((c) => c.label);
    for (const required of [
      'wrong provider',
      'wrong account',
      'other tenant',
      'other school',
      'wrong environment',
      'wrong country',
      'wrong currency',
      'expired authority',
      'revoked authority',
      'collection-only configuration',
    ]) {
      expect(labels).toContain(required);
    }
    // wrong currency applies to the three amount-bearing operations only.
    expect(
      rows.filter(([, label]) => label === 'wrong currency').map(([op]) => op),
    ).toEqual(['MANDATE', 'PAYOUT', 'PROMPT']);
  });

  it('every denial reason maps to a registered code whose registered status matches', () => {
    expect(Object.entries(OPERATION_DENIALS).length).toBeGreaterThan(0);
    for (const [reason, { status, label }] of Object.entries(
      OPERATION_DENIALS,
    )) {
      const code = REGISTERED_CODE[label];
      expect([reason, typeof code]).toEqual([reason, 'string']);
      expect([reason, ERROR_STATUS_MAP[code]]).toEqual([reason, status]);
    }
  });

  describe.each([...SEPARATED_OPERATIONS])('%s positive control', (op) => {
    it('the unchanged baseline request is admitted (the matrix is not vacuous)', async () => {
      const c: MatrixCase = {
        label: 'baseline',
        reason: 'operation_not_admitted',
      };
      expect(
        admitProviderOperation(pureRequest(op), pureDecisions(op, c), NOW),
      ).toMatchObject({
        outcome: 'allow',
      });
      const { db, fixture, controller } = setup(op, c);
      const view = await callRoute(controller, op);
      expect(view).toMatchObject({ operation: op, organization_id: S });
      expect(db.operation_intents.rows).toHaveLength(1);
      // A payout waits for a separate approver; the others dispatch once.
      expect(fixture.dispatchCount(op)).toBe(op === 'PAYOUT' ? 0 : 1);
    });
  });

  it.each(rows)(
    '%s / %s: the pure verdict denies with the exact reason',
    (op, _label, c) => {
      const verdict = admitProviderOperation(
        pureRequest(op, c.request),
        pureDecisions(op, c),
        NOW,
      );
      expect(verdict).toEqual({ outcome: 'deny', reason: c.reason });
    },
  );

  it.each(rows)(
    '%s / %s: the route denies before effect with the registered code and status, zero provider calls',
    async (op, _label, c) => {
      const { db, fixture, controller } = setup(op, c);
      const routeReason = c.routeReason ?? c.reason;
      const { status, label } = OPERATION_DENIALS[routeReason];
      expect(OPERATION_DENIALS[c.reason]).toEqual({ status, label });

      let thrown: unknown;
      try {
        await callRoute(controller, op, c.request);
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toMatchObject({ code: REGISTERED_CODE[label] });
      expect((thrown as HttpException).getStatus()).toBe(status);

      expectNothingWritten(db, fixture);
      const denials = db.audit_logs.rows.filter(
        (r) => r.action === 'operation.admission.denied',
      );
      expect(denials).toHaveLength(1);
      expect(denials[0]).toMatchObject({
        tenant_id: c.request?.tenantId ?? T,
        school_id: c.request?.organizationId ?? S,
        status: routeReason,
        changes: { operation: op, decision_id: null },
      });
    },
  );

  it('an Invalid Date clock never admits (fail closed, not open)', () => {
    expect(Array.from(SEPARATED_OPERATIONS).length).toBeGreaterThan(0);
    for (const op of SEPARATED_OPERATIONS) {
      const c: MatrixCase = {
        label: 'invalid clock',
        reason: 'authority_stale',
      };
      expect(
        admitProviderOperation(
          pureRequest(op),
          pureDecisions(op, c),
          new Date(Number.NaN),
        ),
      ).toEqual({ outcome: 'deny', reason: 'authority_stale' });
    }
  });

  it('an unreadable revocation timestamp is treated as revoked', () => {
    expect(Array.from(SEPARATED_OPERATIONS).length).toBeGreaterThan(0);
    for (const op of SEPARATED_OPERATIONS) {
      const c: MatrixCase = {
        label: 'invalid revoked_at',
        reason: 'authority_revoked',
        decision: { revoked_at: new Date('not-a-date') },
      };
      expect(
        admitProviderOperation(pureRequest(op), pureDecisions(op, c), NOW),
      ).toEqual({
        outcome: 'deny',
        reason: 'authority_revoked',
      });
    }
  });
});
