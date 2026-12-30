/**
 * FR-003 (BP-GLOBAL-AC-004): every effectful feature-19 mutation declares its
 * durable idempotency contract bound to catalogue operation, intent,
 * actor/scope and semantic digest; retries reproduce the same effect, a
 * reused intent with a different request is refused, an unknown outcome stays
 * indeterminate, and an undeclared mutation is denied by default.
 */
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import {
  ConflictException,
  Controller,
  ExecutionContext,
  Get,
  HttpException,
  Logger,
  NotFoundException,
  Post,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { FinanceCollectionRequirement } from '../applicability/finance-collection-applicability.guard';
import {
  assertSameIntent,
  classifyIntentOutcome,
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
  isIndeterminateOutcome,
  replayIntent,
  runWithUnknownOutcome,
  semanticDigest,
} from '../finance-collection-intent.helper';
import {
  FINANCE_COLLECTION_OPERATION_CATALOGUE,
  financeRouteKey,
  findFinanceOperationContract,
  isFinanceMutationMethod,
  requireFinanceOperationContract,
} from './finance-collection-operation.catalogue';
import { FinanceCollectionOperationContractGuard } from './finance-collection-operation-contract.guard';
import {
  financeRoutes,
  financeSourceFiles,
} from './finance-collection-routes.spec-helper';
import {
  canonicalSemanticDigest,
  requestSemanticDigest,
  SemanticDigestInputError,
} from './semantic-digest.helper';
import { createHash } from 'node:crypto';

const routes = financeRoutes();
const mutations = routes.filter((r) => isFinanceMutationMethod(r.method));

function contextFor(
  controller: Function,
  handler: Function,
  headers: Record<string, string> = {},
): ExecutionContext {
  return {
    getClass: () => controller,
    getHandler: () => handler,
    switchToHttp: () => ({ getRequest: () => ({ headers, body: {} }) }),
  } as unknown as ExecutionContext;
}

describe('FR-003 operation catalogue', () => {
  it('finds the feature-19 controllers and at least one mutation route', () => {
    expect(routes.length).toBeGreaterThan(10);
    expect(mutations.length).toBeGreaterThan(10);
  });

  it('declares a contract for every controller mutation route (deny by default)', () => {
    const missing = mutations
      .filter((r) => !findFinanceOperationContract(r.method, r.path))
      .map(
        (r) =>
          `${r.file}#${r.handlerName} ${financeRouteKey(r.method, r.path)}`,
      );
    expect(missing).toEqual([]);
  });

  it('marks every routed contract IMPLEMENTED and every unrouted one SPECIFIED', () => {
    const routed = new Set(
      mutations.map((r) => financeRouteKey(r.method, r.path)),
    );
    expect(
      Array.from(FINANCE_COLLECTION_OPERATION_CATALOGUE).length,
    ).toBeGreaterThan(0);
    for (const c of FINANCE_COLLECTION_OPERATION_CATALOGUE) {
      const key = financeRouteKey(c.method, c.path);
      expect({ key, status: c.status }).toEqual({
        key,
        status: routed.has(key) ? 'IMPLEMENTED' : 'SPECIFIED',
      });
    }
  });

  it('has unique catalogue ids and unique routes', () => {
    const ids = FINANCE_COLLECTION_OPERATION_CATALOGUE.map(
      (c) => c.catalogueOperationId,
    );
    const keys = FINANCE_COLLECTION_OPERATION_CATALOGUE.map((c) =>
      financeRouteKey(c.method, c.path),
    );
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('declares a closed cardinality and a complete binding for every operation', () => {
    expect(
      Array.from(FINANCE_COLLECTION_OPERATION_CATALOGUE).length,
    ).toBeGreaterThan(0);
    for (const c of FINANCE_COLLECTION_OPERATION_CATALOGUE) {
      expect(['NONE', 'ZERO_OR_ONE', 'EFFECT_GRAPH']).toContain(
        c.cardinality.kind,
      );
      if (c.cardinality.kind === 'EFFECT_GRAPH') {
        expect(c.cardinality.nodes.length).toBeGreaterThan(0);
        for (const n of c.cardinality.nodes) {
          expect(n.effect && n.per && n.bound).toBeTruthy();
        }
      }
      expect(c.unknownOutcome).toBe('INDETERMINATE');
      expect(c.binding.resource.length).toBeGreaterThan(0);
      expect(c.binding.digest.length).toBeGreaterThan(0);
      if (c.binding.intent === 'BODY_INTENT_ID') {
        expect(c.binding.idempotencyHeader).toBe('REQUIRED');
        expect(c.binding.actor).toBe('PRINCIPAL');
        expect(c.binding.scope).toBe('PRINCIPAL_CAPABILITY_SCHOOLS');
      } else {
        expect(c.binding).toMatchObject({
          intent: 'PROVIDER_EVENT_ID',
          idempotencyHeader: 'NOT_APPLICABLE',
          actor: 'NONE_PROVIDER_AUTHENTICATED',
          scope: 'PROVIDER_ADMISSION',
        });
      }
    }
  });

  it('binds each implemented session operation to the digest its service computes', () => {
    const source = financeSourceFiles()
      .map((f) => readFileSync(f, 'utf8'))
      .join('\n');
    const notInSource = FINANCE_COLLECTION_OPERATION_CATALOGUE.filter(
      (c) =>
        c.status === 'IMPLEMENTED' &&
        c.binding.intent === 'BODY_INTENT_ID' &&
        c.cardinality.kind !== 'NONE' &&
        !c.catalogueOperationId.endsWith('.resume') &&
        !source.includes(`'${c.catalogueOperationId}'`),
    ).map((c) => c.catalogueOperationId);
    expect(notInSource).toEqual([]);
  });

  it('matches each session contract to the requirement row its handler declares', () => {
    const reflector = new Reflector();
    expect(Array.from(mutations).length).toBeGreaterThan(0);
    for (const r of mutations) {
      const c = findFinanceOperationContract(r.method, r.path);
      if (!c || c.binding.scope !== 'PRINCIPAL_CAPABILITY_SCHOOLS') continue;
      const declared = reflector.getAllAndOverride<string | undefined>(
        'financeCollectionRequirement',
        [r.handler, r.controller],
      );
      expect({ route: r.path, declared }).toEqual({
        route: r.path,
        declared: c.requirementId,
      });
    }
  });

  it('refuses an unknown catalogue id', () => {
    expect(() =>
      requireFinanceOperationContract('finance.unknown.op'),
    ).toThrow();
    expect(requireFinanceOperationContract('finance.waiver.request').path).toBe(
      '/finance/waivers',
    );
  });
});

describe('FR-003 contract guard', () => {
  @Controller('finance/waivers')
  @FinanceCollectionRequirement('BP-INVOICE-WAIVER-001')
  class DeclaredController {
    @Post()
    request() {
      return 'ok';
    }

    @Get()
    list() {
      return [];
    }
  }

  @Controller('finance/undeclared')
  @FinanceCollectionRequirement('BP-INVOICE-WAIVER-001')
  class UndeclaredController {
    @Post(':id/sneak')
    sneak() {
      return 'should never run';
    }
  }

  @Controller('finance/waivers')
  @FinanceCollectionRequirement('BP-PAYMENT-DISPUTE-001')
  class WrongRowController {
    @Post()
    request() {
      return 'ok';
    }
  }

  @Controller('finance/fee-policy-drafts')
  @FinanceCollectionRequirement('BP-FEE-POLICY-DRAFT-001')
  class SpecifiedOnlyController {
    @Post()
    create() {
      return 'ok';
    }
  }

  const guard = new FinanceCollectionOperationContractGuard(new Reflector());
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  it('admits a declared mutation that carries an Idempotency-Key', () => {
    const ctx = contextFor(
      DeclaredController,
      DeclaredController.prototype.request,
      {
        'idempotency-key': [
          '6f1c2a54',
          '-1f7e-4d',
          '55-9a0c-',
          '2a8f6a7d',
          '2b11',
        ].join(''),
      },
    );
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('accepts the legacy X-Idempotency-Key header', () => {
    const ctx = contextFor(
      DeclaredController,
      DeclaredController.prototype.request,
      {
        'x-idempotency-key': 'abc-123',
      },
    );
    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('refuses a declared mutation without a well-formed Idempotency-Key', () => {
    for (const headers of [
      {},
      { 'idempotency-key': '' },
      { 'idempotency-key': 'a b' },
      { 'idempotency-key': 'x'.repeat(129) },
    ]) {
      const ctx = contextFor(
        DeclaredController,
        DeclaredController.prototype.request,
        headers,
      );
      expect(() => guard.canActivate(ctx)).toThrow(HttpException);
    }
  });

  it('lets reads through (their bounds are FR-002)', () => {
    expect(
      guard.canActivate(
        contextFor(DeclaredController, DeclaredController.prototype.list),
      ),
    ).toBe(true);
  });

  it('O-53-4 / DC-5 denies an undeclared mutation with 404 RELEASE.OPERATION.DISABLED and a redacted log', () => {
    const ctx = contextFor(
      UndeclaredController,
      UndeclaredController.prototype.sneak,
      {
        'idempotency-key': 'k1',
      },
    );
    let thrown: unknown;
    try {
      guard.canActivate(ctx);
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    expect((thrown as DomainException).getStatus()).toBe(404);
    expect((thrown as HttpException).getResponse()).toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    const line = String(warn.mock.calls[0]?.[0]);
    expect(line).toContain('UNDECLARED_CONTRACT');
    expect(line).toContain('/finance/undeclared/:id/sneak');
    expect(line).not.toMatch(/k1|[0-9a-f]{8}-[0-9a-f]{4}/);
  });

  it('denies a route whose handler row differs from the contract row', () => {
    const ctx = contextFor(
      WrongRowController,
      WrongRowController.prototype.request,
      { 'idempotency-key': 'k' },
    );
    expect(() => guard.canActivate(ctx)).toThrow(DomainException);
  });

  it('denies a contract that is only SPECIFIED (no implemented, reviewed handler yet)', () => {
    const contract = findFinanceOperationContract(
      'POST',
      '/finance/fee-policy-drafts',
    );
    const ctx = contextFor(
      SpecifiedOnlyController,
      SpecifiedOnlyController.prototype.create,
      { 'idempotency-key': 'k' },
    );
    if (contract?.status === 'SPECIFIED') {
      expect(() => guard.canActivate(ctx)).toThrow(DomainException);
    } else {
      expect(guard.canActivate(ctx)).toBe(true);
    }
  });
});

describe('FR-003 semantic digest', () => {
  it('is independent of key order and nested key order', () => {
    const a = canonicalSemanticDigest('op', {
      b: '2',
      a: { y: 1, x: [1, 'two'] },
    });
    const b = canonicalSemanticDigest('op', {
      a: { x: [1, 'two'], y: 1 },
      b: '2',
    });
    expect(a).toBe(b);
  });

  it('changes when any authorized value, the operation or array order changes', () => {
    const base = canonicalSemanticDigest('op', {
      amount: '10.00',
      currency: 'GHS',
      lines: ['a', 'b'],
    });
    expect(
      canonicalSemanticDigest('op', {
        amount: '10.01',
        currency: 'GHS',
        lines: ['a', 'b'],
      }),
    ).not.toBe(base);
    expect(
      canonicalSemanticDigest('op', {
        amount: '10.00',
        currency: 'NGN',
        lines: ['a', 'b'],
      }),
    ).not.toBe(base);
    expect(
      canonicalSemanticDigest('op', {
        amount: '10.00',
        currency: 'GHS',
        lines: ['b', 'a'],
      }),
    ).not.toBe(base);
    expect(
      canonicalSemanticDigest('op2', {
        amount: '10.00',
        currency: 'GHS',
        lines: ['a', 'b'],
      }),
    ).not.toBe(base);
  });

  it('keeps strings exact and never confuses an array with an object', () => {
    expect(canonicalSemanticDigest('op', { r: 'a' })).not.toBe(
      canonicalSemanticDigest('op', { r: 'a ' }),
    );
    expect(canonicalSemanticDigest('op', { r: [['k', 'v']] })).not.toBe(
      canonicalSemanticDigest('op', { r: { k: 'v' } }),
    );
    expect(canonicalSemanticDigest('op', { n: -0 })).toBe(
      canonicalSemanticDigest('op', { n: 0 }),
    );
  });

  it('treats a top-level undefined as null, and refuses unknowable input', () => {
    expect(canonicalSemanticDigest('op', { a: undefined })).toBe(
      canonicalSemanticDigest('op', { a: null }),
    );
    expect(() => canonicalSemanticDigest('op', { n: Number.NaN })).toThrow(
      SemanticDigestInputError,
    );
    expect(() =>
      canonicalSemanticDigest('op', { f: (() => 1) as unknown as string }),
    ).toThrow(SemanticDigestInputError);
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => canonicalSemanticDigest('op', { c: cyclic })).toThrow(
      SemanticDigestInputError,
    );
    expect(() => canonicalSemanticDigest('', {})).toThrow(
      SemanticDigestInputError,
    );
  });

  it('is byte-identical to the original flat encoding, so stored digests stay valid', () => {
    const fields = {
      invoice_id: 'i1',
      amount: '5.00',
      reason: null,
      currency: 'KES',
    };
    const legacy = createHash('sha256')
      .update(
        JSON.stringify([
          'finance.waiver.request',
          Object.keys(fields)
            .sort()
            .map((k) => [
              k,
              (fields as Record<string, string | null>)[k] ?? null,
            ]),
        ]),
      )
      .digest('hex');
    expect(semanticDigest('finance.waiver.request', fields)).toBe(legacy);
  });

  it('binds scope from the principal and ignores transport-only fields', () => {
    const base = {
      catalogueOperationId: 'finance.waiver.request',
      tenantId: 't1',
      organizationId: 's1',
      actorId: 'u1',
      body: { invoice_id: 'i1', amount: '1.00', intent_id: 'x' },
    };
    const d = requestSemanticDigest(base);
    expect(
      requestSemanticDigest({
        ...base,
        body: { ...base.body, intent_id: 'y', request_id: 'r' },
      }),
    ).toBe(d);
    expect(requestSemanticDigest({ ...base, tenantId: 't2' })).not.toBe(d);
    expect(requestSemanticDigest({ ...base, organizationId: 's2' })).not.toBe(
      d,
    );
    expect(requestSemanticDigest({ ...base, actorId: 'u2' })).not.toBe(d);
  });
});

describe('FR-003 replay and unknown outcomes', () => {
  it('refuses a reused intent with a different digest with the registered code', () => {
    let thrown: unknown;
    try {
      assertSameIntent('digest-a', 'digest-b');
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(ConflictException);
    expect((thrown as HttpException).getResponse()).toMatchObject({
      code: IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
  });

  it('refuses a stored row with no digest (it cannot prove sameness)', () => {
    expect(() => assertSameIntent(null, 'd')).toThrow(ConflictException);
    expect(() => assertSameIntent(undefined, 'd')).toThrow(ConflictException);
  });

  it('replays the same stored effect for the same digest', () => {
    const present = jest.fn(() => ({ id: 'effect-1' }));
    const out = replayIntent({ semantic_digest: 'd', state: 'applied' }, 'd', {
      intentId: 'i',
      committed: ['applied'],
      present,
    });
    expect(out).toEqual({ id: 'effect-1' });
    expect(present).toHaveBeenCalledTimes(1);
  });

  it('reports a stored non-conclusive state as indeterminate, never success', () => {
    for (const state of [
      'reserved',
      'indeterminate',
      'pending',
      'something_new',
      null,
      '',
    ]) {
      const out = replayIntent(
        { semantic_digest: 'd', state, effect_id: 'e1' },
        'd',
        {
          intentId: 'i',
          committed: ['settled'],
          refused: ['failed'],
          present: () => ({ state: 'settled' }),
        },
      );
      expect(isIndeterminateOutcome(out)).toBe(true);
      expect(out).toMatchObject({
        committed: false,
        effect_id: 'e1',
        next: 'RECONCILE',
      });
    }
  });

  it('classifies only explicitly committed states as COMMITTED', () => {
    const states = { committed: ['settled'], refused: ['failed'] };
    expect(classifyIntentOutcome('settled', states)).toBe('COMMITTED');
    expect(classifyIntentOutcome('failed', states)).toBe('REFUSED');
    expect(classifyIntentOutcome('indeterminate', states)).toBe(
      'INDETERMINATE',
    );
    expect(classifyIntentOutcome(undefined, states)).toBe('INDETERMINATE');
  });

  it('turns an unknowable failure into indeterminate and rethrows a known refusal', async () => {
    const lost = await runWithUnknownOutcome('i', 'e', async () => {
      throw new Error('socket hang up');
    });
    expect(lost).toMatchObject({
      state: 'indeterminate',
      committed: false,
      intent_id: 'i',
      effect_id: 'e',
    });
    await expect(
      runWithUnknownOutcome('i', null, async () => {
        throw new NotFoundException('Obligation not found');
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      runWithUnknownOutcome('i', null, async () => 'done'),
    ).resolves.toBe('done');
  });
});
