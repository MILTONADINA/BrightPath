/**
 * Feature 19 proof rows FR-001, FR-003, FR-006 and FR-013. Every case drives
 * the real service, guard, helper or validator; only the Prisma boundary (the
 * in-memory ledger and provider stores) is simulated.
 */
import 'reflect-metadata';
import { ConflictException, Logger, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  FINANCE_COLLECTION_OPERATION_CATALOGUE,
  isFinanceMutationMethod,
} from '../contracts/finance-collection-operation.catalogue';
import { requestSemanticDigest } from '../contracts/semantic-digest.helper';
import { financeRoutes } from '../contracts/finance-collection-routes.spec-helper';
import {
  indeterminateOutcome,
  isIndeterminateOutcome,
  replayIntent,
  runWithUnknownOutcome,
} from '../finance-collection-intent.helper';
import { FinanceWaiverService } from '../finance-waiver.service';
import { FinanceLedgerReadModelService } from '../ledger/ledger-read-model.service';
import {
  INVOICE_A,
  OTHER_SCHOOL,
  PREPARER,
  TENANT,
  ledgerStore,
  scope,
} from '../ledger/ledger.spec-helper';
import {
  ACTOR,
  harness,
  intentDto,
  TENANT as PROVIDER_TENANT,
} from '../provider/provider.spec-harness';
import {
  SYNC_OFFLINE_RELEASE_PROFILE,
  isOperationListed,
} from '../../sync/sync-offline-profile';
import { SYNC_OPERATION_IDS } from '../../sync/sync-operation-catalogue';
import { ALLOWED_SYNC_TABLES } from '../../sync/sync-helper.service';
import { SyncOperationRecordDto } from '../../sync/dto/sync-operation-record.dto';
import { validateOperation } from '../../sync/sync-operation-validate.helper';
import { SYNC_OPERATION_JOURNEYS } from '../../sync/sync-operation-journey';

const INVOICE_SIBLING = '77777777-7777-4777-8777-777777777777';
const SCOPE_OTHER = '66666666-6666-4666-8666-666666666666';
const FOREIGN_TENANT = '99999999-9999-4999-8999-999999999999';
const intent = (n: number) =>
  `19000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

describe('BP-GLOBAL-AC-003 FR-001 scope is derived from the principal and predicated on every read', () => {
  it('BP-GLOBAL-AC-003 FR-001 a balance read of an obligation in a sibling school answers the same non-leaking not-found as a foreign tenant', async () => {
    const store = ledgerStore();
    store.seedInvoice({ id: INVOICE_A, total: '100.00' });
    store.seedInvoice({
      id: INVOICE_SIBLING,
      total: '100.00',
      organizationId: OTHER_SCHOOL,
    });
    const readModel = new FinanceLedgerReadModelService(store.prisma as never);
    // Positive control: the own-tenant, own-school obligation is readable, so
    // the denials below are caused by the predicates and not by an empty store.
    const own = await readModel.balance(INVOICE_A, TENANT, scope);
    expect(own.obligation_id).toBe(INVOICE_A);
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const logged = jest.spyOn(Logger.prototype, 'log').mockImplementation();
    const sibling = await readModel
      .balance(INVOICE_SIBLING, TENANT, scope)
      .catch((e: unknown) => e);
    const foreign = await readModel
      .balance(INVOICE_A, FOREIGN_TENANT, scope)
      .catch((e: unknown) => e);
    const missing = await readModel
      .balance('88888888-8888-4888-8888-8888888888ff', TENANT, scope)
      .catch((e: unknown) => e);
    for (const denied of [sibling, foreign, missing])
      expect(denied).toBeInstanceOf(NotFoundException);
    const body = (e: unknown) =>
      JSON.stringify((e as NotFoundException).getResponse());
    expect(body(sibling)).toBe(body(foreign));
    expect(body(sibling)).toBe(body(missing));
    const logLines = JSON.stringify([...warn.mock.calls, ...logged.mock.calls]);
    warn.mockRestore();
    logged.mockRestore();
    for (const id of [
      OTHER_SCHOOL,
      INVOICE_A,
      INVOICE_SIBLING,
      FOREIGN_TENANT,
      TENANT,
    ]) {
      expect(body(sibling)).not.toContain(id);
      expect(logLines).not.toContain(id);
    }
  });

  it('BP-GLOBAL-AC-003 FR-001 a waiver request looks its obligation up under the principal tenant and only the capability schools', async () => {
    const store = ledgerStore();
    store.seedInvoice({ id: INVOICE_A, total: '100.00' });
    const waivers = new FinanceWaiverService(store.prisma as never);
    await waivers.request(TENANT, scope, PREPARER, {
      intent_id: intent(1),
      invoice_id: INVOICE_A,
      amount: '10.00',
      currency: 'KES',
      reason: 'Bursary committee decision',
      policy_reference: 'school-waiver-policy-v1',
    } as never);
    const where = JSON.stringify(
      store.tx.invoices.findFirst.mock.calls.map((c) => c[0].where),
    );
    expect(where).toContain(TENANT);
    expect(where).toContain(scope.organizationIds[0]);
    expect(where).not.toContain(OTHER_SCHOOL);
    expect(store.tx.finance_waivers.rows[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: scope.organizationIds[0],
    });
  });

  it('BP-GLOBAL-AC-003 FR-001 no implemented operation takes its tenant, school or actor from the client', () => {
    const implemented = FINANCE_COLLECTION_OPERATION_CATALOGUE.filter(
      (c) => c.status === 'IMPLEMENTED',
    );
    expect(implemented.length).toBeGreaterThan(10);
    for (const c of implemented) {
      expect(['PRINCIPAL', 'NONE_PROVIDER_AUTHENTICATED']).toContain(
        c.binding.actor,
      );
      expect(['PRINCIPAL_CAPABILITY_SCHOOLS', 'PROVIDER_ADMISSION']).toContain(
        c.binding.scope,
      );
    }
  });

  it('BP-GLOBAL-AC-003 FR-001 a forged tenant or school on a mutation body is refused by the DTO whitelist', async () => {
    const bodies = financeRoutes().filter(
      (r) => isFinanceMutationMethod(r.method) && r.bodyType,
    );
    expect(bodies.length).toBeGreaterThan(10);
    for (const r of bodies) {
      const dto = plainToInstance(r.bodyType as new () => object, {
        tenant_id: FOREIGN_TENANT,
        school_id: OTHER_SCHOOL,
        actor_id: FOREIGN_TENANT,
      });
      const errors = await validate(dto, {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      const refused = new Set(errors.map((e) => e.property));
      for (const field of ['tenant_id', 'school_id', 'actor_id']) {
        expect({
          dto: r.bodyType?.name,
          field,
          refused: refused.has(field),
        }).toEqual({
          dto: r.bodyType?.name,
          field,
          refused: true,
        });
      }
    }
  });
});

describe('BP-GLOBAL-AC-004 FR-003 every effectful mutation has a durable idempotency contract', () => {
  it('BP-GLOBAL-AC-004 FR-003 each implemented mutation declares a closed cardinality, a required idempotency key and an indeterminate unknown outcome', () => {
    expect(
      Array.from(
        FINANCE_COLLECTION_OPERATION_CATALOGUE.filter(
          (x) => x.status === 'IMPLEMENTED',
        ),
      ).length,
    ).toBeGreaterThan(0);
    for (const c of FINANCE_COLLECTION_OPERATION_CATALOGUE.filter(
      (x) => x.status === 'IMPLEMENTED',
    )) {
      expect(['NONE', 'ZERO_OR_ONE', 'EFFECT_GRAPH']).toContain(
        c.cardinality.kind,
      );
      expect(c.unknownOutcome).toBe('INDETERMINATE');
      expect(c.binding.digest.length).toBeGreaterThan(0);
      if (c.binding.actor === 'PRINCIPAL') {
        expect(c.binding.intent).toBe('BODY_INTENT_ID');
        expect(c.binding.idempotencyHeader).toBe('REQUIRED');
      }
    }
  });

  it('BP-GLOBAL-AC-004 FR-003 a retried waiver request reproduces the one stored effect and a changed retry is a conflict', async () => {
    const store = ledgerStore();
    store.seedInvoice({ id: INVOICE_A, total: '500.00' });
    const waivers = new FinanceWaiverService(store.prisma as never);
    const dto = {
      intent_id: intent(2),
      invoice_id: INVOICE_A,
      amount: '25.00',
      currency: 'KES',
      reason: 'Bursary committee decision',
      policy_reference: 'school-waiver-policy-v1',
    } as never;
    const first = await waivers.request(TENANT, scope, PREPARER, dto);
    const replay = await waivers.request(TENANT, scope, PREPARER, dto);
    expect(replay.id).toBe(first.id);
    expect(store.tx.finance_waivers.rows).toHaveLength(1);
    await expect(
      waivers.request(TENANT, scope, PREPARER, {
        ...(dto as object),
        amount: '26.00',
      } as never),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(store.tx.finance_waivers.rows).toHaveLength(1);
  });

  it('BP-GLOBAL-AC-004 FR-003 the semantic digest binds operation, tenant, school and actor but not the transport intent', () => {
    const base = {
      catalogueOperationId: 'finance.credit.request',
      tenantId: TENANT,
      organizationId: OTHER_SCHOOL,
      actorId: PREPARER,
      body: { amount: '1.00', currency: 'KES', intent_id: intent(3) },
    };
    const digest = requestSemanticDigest(base);
    expect(
      requestSemanticDigest({
        ...base,
        body: { ...base.body, intent_id: intent(4) },
      }),
    ).toBe(digest);
    expect(
      requestSemanticDigest({
        ...base,
        catalogueOperationId: 'finance.waiver.request',
      }),
    ).not.toBe(digest);
    for (const changed of [
      { tenantId: FOREIGN_TENANT },
      { organizationId: SCOPE_OTHER },
      { organizationId: null },
      { actorId: SCOPE_OTHER },
      { actorId: null },
    ])
      expect(requestSemanticDigest({ ...base, ...changed })).not.toBe(digest);
    expect(
      requestSemanticDigest({
        ...base,
        body: { ...base.body, amount: '1.01' },
      }),
    ).not.toBe(digest);
  });

  it('BP-GLOBAL-AC-004 FR-003 a lost response and every non-conclusive stored state stay indeterminate, never success', async () => {
    const lost = await runWithUnknownOutcome(intent(5), intent(6), async () => {
      throw new Error('connection reset');
    });
    expect(isIndeterminateOutcome(lost)).toBe(true);
    expect(lost).toEqual(
      indeterminateOutcome(intent(5), intent(6), 'RECONCILE'),
    );
    const stored = replayIntent(
      { semantic_digest: 'd', state: 'reserved', effect_id: intent(6) },
      'd',
      {
        intentId: intent(5),
        committed: ['settled'],
        present: () => ({ state: 'settled' }),
      },
    );
    expect(isIndeterminateOutcome(stored)).toBe(true);
    expect(() =>
      replayIntent({ semantic_digest: 'other', state: 'settled' }, 'd', {
        intentId: intent(5),
        committed: ['settled'],
        present: () => ({ state: 'settled' }),
      }),
    ).toThrow(ConflictException);
  });
});

describe('BP-GLOBAL-AC-005 FR-006 the finance collection is online-only: nothing is queued or replayed offline', () => {
  const FINANCE_TABLES = [
    'invoices',
    'payments',
    'collection_settlements',
    'ledger_allocations',
    'ledger_adjustments',
    'finance_waivers',
    'finance_fee_items',
    'provider_intents',
  ];

  it('BP-GLOBAL-AC-005 FR-006 no finance table is syncable and no finance operation is in the offline catalogue or release profile', () => {
    for (const table of FINANCE_TABLES)
      expect(ALLOWED_SYNC_TABLES as readonly string[]).not.toContain(table);
    for (const id of SYNC_OPERATION_IDS) {
      expect(id).not.toMatch(
        /invoice|payment|settlement|ledger|waiver|fee|provider|credit|refund|dispute/,
      );
    }
    for (const c of FINANCE_COLLECTION_OPERATION_CATALOGUE) {
      expect(
        isOperationListed(SYNC_OFFLINE_RELEASE_PROFILE, c.catalogueOperationId),
      ).toBe(false);
      expect(SYNC_OPERATION_IDS as readonly string[]).not.toContain(
        c.catalogueOperationId,
      );
    }
  });

  it('BP-GLOBAL-AC-005 FR-006 an offline push of a finance operation is refused by the DTO and by the server validator before any write', async () => {
    const attempt = (operationId: string) =>
      ({
        operation_id: operationId,
        intent_id: intent(7),
        idempotency_key: 'intent-offline-0001',
        semantic_digest: 'a'.repeat(64),
        sequence: 1,
        dependencies: [],
        record_id: intent(8),
        payload: { id: intent(8), amount: '10.00' },
      }) as unknown as SyncOperationRecordDto;
    for (const operationId of [
      'invoices.upsert',
      'finance.waiver.request',
      'collection_settlements.upsert',
    ]) {
      const dto = plainToInstance(SyncOperationRecordDto, attempt(operationId));
      const errors = await validate(dto);
      expect(errors.map((e) => e.property)).toContain('operation_id');
      let thrown: unknown;
      try {
        validateOperation(
          attempt(operationId),
          SYNC_OFFLINE_RELEASE_PROFILE,
          SYNC_OPERATION_JOURNEYS,
        );
      } catch (e) {
        thrown = e;
      }
      expect(thrown).toBeInstanceOf(DomainException);
      expect((thrown as DomainException).code).toBe(
        ErrorCode.SYNC_ENVELOPE_REFUSED,
      );
    }
  });

  it('BP-GLOBAL-AC-005 FR-006 a lost provider response is retried online under the same intent and never charges twice', async () => {
    let providerCalls = 0;
    const h = harness({
      script: () => {
        providerCalls += 1;
        return Promise.reject(new Error('response lost'));
      },
    });
    const dto = intentDto();
    const first = await h.intents.initiate(
      PROVIDER_TENANT,
      h.scope,
      ACTOR,
      'key-proof-0006',
      dto,
    );
    const retry = await h.intents.initiate(
      PROVIDER_TENANT,
      h.scope,
      ACTOR,
      'key-proof-0006',
      dto,
    );
    expect(retry.effect_id).toBe(first.effect_id);
    expect(retry.intent_id).toBe(dto.intent_id);
    expect(providerCalls).toBe(1);
  });
});

describe('BP-GLOBAL-AC-005 FR-013 an offline or lost initiation can never charge or show a settled or failed status', () => {
  it('BP-GLOBAL-AC-005 FR-013 a lost initiation response stays indeterminate with its reservation and a new intent cannot invite a second charge', async () => {
    const h = harness({ script: () => Promise.reject(new Error('timeout')) });
    const first = await h.intents.initiate(
      PROVIDER_TENANT,
      h.scope,
      ACTOR,
      'key-proof-0013',
      intentDto(),
    );
    expect(first.state).toBe('indeterminate');
    expect(first.reserved_amount).toBe('1500.00');
    await expect(
      h.intents.initiate(
        PROVIDER_TENANT,
        h.scope,
        ACTOR,
        'key-proof-0014',
        intentDto(),
      ),
    ).rejects.toBeInstanceOf(DomainException);
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it('BP-GLOBAL-AC-005 FR-013 after reconnect the same intent shows neither settled nor failed until authenticated evidence exists', async () => {
    const h = harness({
      script: () => Promise.reject(new Error('socket hang up')),
    });
    const dto = intentDto();
    const states: string[] = [];
    for (let i = 0; i < 3; i += 1) {
      states.push(
        (
          await h.intents.initiate(
            PROVIDER_TENANT,
            h.scope,
            ACTOR,
            'key-proof-0015',
            dto,
          )
        ).state,
      );
    }
    expect(states).toEqual(['indeterminate', 'indeterminate', 'indeterminate']);
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
  });

  it('BP-GLOBAL-AC-005 FR-013 no offline operation id can carry a charge: the offline catalogue holds no provider or payment operation', () => {
    expect(Object.keys(SYNC_OPERATION_JOURNEYS).join(' ')).not.toMatch(
      /payment|provider|charge|initiate/,
    );
  });
});
