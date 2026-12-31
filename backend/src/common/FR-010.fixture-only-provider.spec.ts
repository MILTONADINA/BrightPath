/**
 * FR-010 (BP-BLUEPRINT-0450-MANDATE-001, -PAYOUT-001, -PROMPT-001,
 * -TOKENIZE-001): real provider values and behaviour remain unresolved
 * inputs. This feature's evidence uses isolated approved fixtures only and
 * MUST NOT make a real provider call or cause a real money effect.
 *
 * Proved here:
 * - the FixtureProvider records every dispatch and query for all four
 *   operations when they run end to end through the real service, the
 *   payout approval and the reconciliation-by-query path;
 * - the module's default adapter binding is NoLiveProviderAdapter, and a
 *   full run of each operation through it ends FAILED (not sent) with no
 *   SUCCEEDED state, no bound token and no money record marked settled;
 * - spies on global fetch, http, https and net record zero outbound calls
 *   across every run above.
 */
import { Prisma } from '@prisma/client';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import type { PrismaService } from '../prisma/prisma.service';
import type { EncryptionService } from './encryption.service';
import {
  FixtureProvider,
  approvingFixtureEntitlements,
} from './fixtures/provider-operation-fixture-provider';
import {
  type ProviderOperationFakePrisma,
  createProviderOperationFakePrisma,
} from './fixtures/provider-operation-fake-prisma';
import type { ProviderOperationGrantTable } from './capabilities/provider-money-messages-identity.capabilities';
import {
  type MoneyOperation,
  type SeparatedOperation,
  SEPARATED_OPERATIONS,
} from './graph-provider-money-messages-identity-policy-helper';
import { ProviderMoneyMessagesIdentityService } from '../finance/provider-money-messages-identity.service';
import { ProviderOperationsReadService } from '../finance/provider-operations-read.service';
import { ProviderMoneyMessagesIdentityModule } from '../finance/provider-money-messages-identity.module';
import {
  NoLiveProviderAdapter,
  PROVIDER_OPERATION_ADAPTER,
  type ProviderOperationAdapter,
} from '../finance/provider-operation-adapter';
import type {
  ProviderOperationActor,
  ProviderOperationView,
} from '../finance/provider-money-messages-identity.helper';

const T = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const S = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const PAYER = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

const GRANTS: ProviderOperationGrantTable = {
  'finance.mandate.create': ['finance'],
  'finance.payout.create': ['finance'],
  'finance.payout.approve': ['finance'],
  'finance.prompt.send': ['finance'],
  'finance.tokenize.start': ['finance'],
  'finance.operation.read': ['finance'],
  'finance.operation.reconcile': ['finance'],
};

const actor = (userId: string): ProviderOperationActor => ({
  tenantId: T,
  userId,
  roleRows: [{ role: 'finance', organization_id: null }],
  scope: { tenantWide: true, organizationIds: [] },
});
const PREPARER = actor('dddddddd-dddd-4ddd-8ddd-dddddddddddd');
const APPROVER = actor('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');

let seq = 0;
const uuid = (): string => {
  seq += 1;
  return `fafafafa-fafa-4afa-8afa-${seq.toString(16).padStart(12, 'f')}`;
};

function seedDecision(
  db: ProviderOperationFakePrisma,
  operation: MoneyOperation,
): void {
  db.provider_operation_decisions.rows.push({
    id: `dec-${operation}-${uuid()}`,
    tenant_id: T,
    organization_id: S,
    family: 'MONEY',
    operation,
    provider: 'fixture',
    product_version: 'fixture-1',
    account_ref: 'acct-1',
    environment: 'SANDBOX',
    country: 'KE',
    currency: operation === 'TOKENIZE' ? null : 'KES',
    evidence_digest: 'fixture',
    valid_from: new Date('2026-01-01T00:00:00Z'),
    valid_to: new Date('2099-01-01T00:00:00Z'),
    revoked_at: null,
  });
}

/** FR-014: the fee invoice a PROMPT reserves against (payable, KES, headroom). */
const INVOICE = '99999999-9999-4999-8999-99999999f010';
function seedInvoice(db: ProviderOperationFakePrisma): void {
  db.invoices.rows.push({
    id: INVOICE,
    tenant_id: T,
    organization_id: S,
    total_amount: new Prisma.Decimal('100000.00'),
    amount_paid: new Prisma.Decimal('0.00'),
    currency: 'KES',
    status: 'pending',
    deleted_at: null,
  });
}

function setup(adapter: ProviderOperationAdapter) {
  const db = createProviderOperationFakePrisma();
  for (const op of SEPARATED_OPERATIONS) seedDecision(db, op);
  seedInvoice(db);
  const encryption = {
    encrypt: (v: string) => `ciphertext:${Buffer.from(v).toString('base64')}`,
  } as unknown as EncryptionService;
  const prisma = db as unknown as PrismaService;
  return {
    db,
    service: new ProviderMoneyMessagesIdentityService(
      prisma,
      encryption,
      adapter,
      GRANTS,
      approvingFixtureEntitlements(),
    ),
    reads: new ProviderOperationsReadService(
      prisma,
      encryption,
      adapter,
      GRANTS,
    ),
  };
}

const base = () => ({
  intent_id: uuid(),
  organization_id: S,
  provider: 'fixture',
  account_ref: 'acct-1',
  environment: 'SANDBOX' as const,
  country: 'KE',
});

/** Run one operation end to end: create (plus approval for a payout). */
async function run(
  service: ProviderMoneyMessagesIdentityService,
  operation: SeparatedOperation,
): Promise<ProviderOperationView> {
  switch (operation) {
    case 'MANDATE':
      return service.createMandate(PREPARER, {
        ...base(),
        amount_minor: '120000',
        currency: 'KES',
        payer_id: PAYER,
        obligation_ref: 'plan-1',
      });
    case 'PAYOUT': {
      const requested = await service.createPayout(PREPARER, {
        ...base(),
        amount_minor: '50000',
        currency: 'KES',
        recipient_ref: 'rcpt-1',
      });
      return service.approvePayout(APPROVER, requested.id, {
        intent_id: uuid(),
      });
    }
    case 'PROMPT':
      return service.createPrompt(PREPARER, {
        ...base(),
        amount_minor: '2500',
        currency: 'KES',
        payer_id: PAYER,
        obligation_ref: INVOICE,
      });
    default:
      return service.startTokenization(PREPARER, {
        ...base(),
        payer_id: PAYER,
      });
  }
}

/** Every outbound network primitive a provider client could use. */
function spyOnNetwork() {
  const refuse = (): never => {
    throw new Error(
      'FR-010: a provider-operation path attempted a network call',
    );
  };
  const spies = [
    jest.spyOn(globalThis, 'fetch').mockImplementation(refuse),
    jest.spyOn(http, 'request').mockImplementation(refuse),
    jest.spyOn(http, 'get').mockImplementation(refuse),
    jest.spyOn(https, 'request').mockImplementation(refuse),
    jest.spyOn(https, 'get').mockImplementation(refuse),
    jest.spyOn(net, 'connect').mockImplementation(refuse),
    jest.spyOn(net, 'createConnection').mockImplementation(refuse),
  ];
  return {
    totalCalls: () => spies.reduce((n, s) => n + s.mock.calls.length, 0),
    restore: () => spies.forEach((s) => s.mockRestore()),
  };
}

describe('FR-010 (BP-BLUEPRINT-0450-PROMPT-001, BP-BLUEPRINT-0450-TOKENIZE-001) fixture-only provider: no real provider call and no real money effect', () => {
  let network: ReturnType<typeof spyOnNetwork>;
  beforeEach(() => {
    network = spyOnNetwork();
  });
  afterEach(() => {
    network.restore();
  });

  it('FR-010 the FixtureProvider records the dispatch and query of each of the four operations and nothing reaches the network', async () => {
    const fixture = new FixtureProvider({
      MANDATE: 'TIMEOUT_AFTER_SEND',
      PAYOUT: 'TIMEOUT_AFTER_SEND',
      PROMPT: 'TIMEOUT_AFTER_SEND',
      TOKENIZE: 'TIMEOUT_AFTER_SEND',
    });
    fixture.setQueryOutcome('SUCCEEDED');
    const { service, reads } = setup(fixture);

    for (const operation of SEPARATED_OPERATIONS) {
      const sent = await run(service, operation);
      expect(sent.state).toBe('INDETERMINATE');
      const reconciled = await reads.reconcile(APPROVER, sent.id);
      expect(reconciled.state).toBe('SUCCEEDED');

      const recorded = fixture.calls.filter(
        (c) => c.request.operation === operation,
      );
      expect(recorded.map((c) => c.kind)).toEqual(['dispatch', 'query']);
      for (const call of recorded) {
        expect(call.request).toMatchObject({
          operation,
          effectId: sent.effect_id,
          provider: 'fixture',
          accountRef: 'acct-1',
          environment: 'SANDBOX',
          country: 'KE',
        });
      }
    }
    expect(fixture.dispatchCount()).toBe(SEPARATED_OPERATIONS.length);
    expect(fixture.calls).toHaveLength(SEPARATED_OPERATIONS.length * 2);
    expect(network.totalCalls()).toBe(0);
  });

  it('FR-010 the module binds NoLiveProviderAdapter as the default provider adapter', () => {
    const providers = Reflect.getMetadata(
      'providers',
      ProviderMoneyMessagesIdentityModule,
    ) as Array<{ provide?: unknown; useFactory?: () => unknown }>;
    const binding = providers.find(
      (p) => typeof p === 'object' && p.provide === PROVIDER_OPERATION_ADAPTER,
    );
    // Without the practice setting the factory gives the no-live adapter.
    expect(binding?.useFactory?.()).toBeInstanceOf(NoLiveProviderAdapter);
  });

  it('FR-010 a full run of each operation through the default adapter sends nothing and causes no money effect', async () => {
    const adapter = new NoLiveProviderAdapter();
    const dispatch = jest.spyOn(adapter, 'dispatch');
    const query = jest.spyOn(adapter, 'query');
    const { db, service, reads } = setup(adapter);

    for (const operation of SEPARATED_OPERATIONS) {
      const view = await run(service, operation);
      // NOT_SENT: the provider did not act, so the effect closes FAILED.
      expect(view.state).toBe('FAILED');
      expect(view.provider_reference).toBeNull();
      expect(view.hosted_entry_ref ?? null).toBeNull();
      // A FAILED operation is terminal: reconciliation never asks again.
      expect((await reads.reconcile(APPROVER, view.id)).state).toBe('FAILED');
    }

    expect(dispatch).toHaveBeenCalledTimes(SEPARATED_OPERATIONS.length);
    expect(query).not.toHaveBeenCalled();
    expect(network.totalCalls()).toBe(0);

    // No real money effect: nothing settled, nothing bound, no provider ref.
    expect(db.operation_intents.rows.map((r) => r.state)).toEqual(
      SEPARATED_OPERATIONS.map(() => 'FAILED'),
    );
    expect(
      db.operation_effects.rows.every((r) => r.provider_ref === null),
    ).toBe(true);
    expect(
      db.operation_effect_transitions.rows.some(
        (r) => r.to_state === 'SUCCEEDED',
      ),
    ).toBe(false);
    expect(db.payment_methods_tokens.rows).toHaveLength(0);
    expect(db.mandates.rows.map((r) => r.status)).toEqual(['FAILED']);
    expect(db.payouts.rows.map((r) => r.status)).toEqual(['FAILED']);
  });

  it('FR-010 the default adapter answers NOT_SENT for dispatch and query without touching the network', async () => {
    const adapter = new NoLiveProviderAdapter();
    expect(await adapter.dispatch()).toEqual({
      outcome: 'NOT_SENT',
      providerRef: null,
      accountRef: null,
      currency: null,
    });
    expect((await adapter.query()).outcome).toBe('NOT_SENT');
    expect(network.totalCalls()).toBe(0);
  });
});
