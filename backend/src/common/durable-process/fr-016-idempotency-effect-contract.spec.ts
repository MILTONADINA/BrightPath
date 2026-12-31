// INV-VERIFY-024-TOPOLOGY: Verifies AppModule registers the shared idempotency interceptor once as APP_INTERCEPTOR provider wiring.
/**
 * FR-016 (feature 15): every effectful mutation in scope implements the
 * declared durable idempotency/effect contract: a mandatory body intent_id,
 * a mandatory Idempotency-Key bound by the shared IdempotencyInterceptor to
 * catalogue_operation_id + actor/scope + semantic digest (one store:
 * idempotency_keys), and a ledgered external-effect disposition.
 */
import 'reflect-metadata';
import * as fs from 'fs';
import * as path from 'path';
import { CallHandler, ExecutionContext, RequestMethod } from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { Reflector } from '@nestjs/core';
import { getMetadataStorage } from 'class-validator';
import { lastValueFrom, of } from 'rxjs';
import { FileLifecycleController } from '../../files/lifecycle/file-lifecycle.controller';
import { ApiFileIssuanceController } from '../../files/api-file-issuance.controller';
import { FilesUsageController } from '../../files/usage/files-usage.controller';
import { AnnouncementVersionsController } from '../../communication/announcement-versions/announcement-versions.controller';
import { MessageVersionsController } from '../../messages/message-versions/message-versions.controller';
import { ReleaseActivationController } from '../../release-activation/release-activation.controller';
import { FileScanResultController } from '../../files/lifecycle/file-scan-result.controller';
import { FilesCleanupController } from '../../files/usage/files-cleanup.controller';
import { IdempotencyInterceptor } from '../interceptors/idempotency.interceptor';
import { SKIP_IDEMPOTENCY_KEY } from '../skip-idempotency.decorator';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  DURABLE_MUTATION_KEY,
  DurableMutationContract,
  DurableMutationContractGuard,
} from './durable-mutation.decorator';
import {
  DURABLE_PROCESS_CONTRACT_EXCLUSIONS,
  DURABLE_PROCESS_EXTERNAL_EFFECTS,
} from './durable-process-contract';

import { EvidenceCriteriaPublicationController } from '../../admissions-publication-http/evidence-criteria-publication.controller';
import { OfferTermsPublicationController } from '../../admissions-publication-http/offer-terms-publication.controller';
import { ExpiryPolicyPublicationController } from '../../admissions-publication-http/expiry-policy-publication.controller';
import { CapacityPublicationController } from '../../admissions-publication-http/capacity-publication.controller';

type Ctor = { name: string; prototype: Record<string, unknown> };
const IN_SCOPE: Ctor[] = [
  FileLifecycleController,
  FilesUsageController,
  AnnouncementVersionsController,
  MessageVersionsController,
  ReleaseActivationController,
  EvidenceCriteriaPublicationController,
  OfferTermsPublicationController,
  ExpiryPolicyPublicationController,
  CapacityPublicationController,
] as unknown as Ctor[];
const EFFECTFUL = new Set<RequestMethod>([
  RequestMethod.POST,
  RequestMethod.PUT,
  RequestMethod.PATCH,
  RequestMethod.DELETE,
]);

function handlers(
  ctor: Ctor,
): Array<{ name: string; fn: object; method: RequestMethod }> {
  return Object.getOwnPropertyNames(ctor.prototype)
    .filter((name) => name !== 'constructor')
    .map((name) => ({ name, fn: ctor.prototype[name] as object }))
    .filter(
      ({ fn }) =>
        typeof fn === 'function' && Reflect.hasMetadata(METHOD_METADATA, fn),
    )
    .map((h) => ({
      ...h,
      method: Reflect.getMetadata(METHOD_METADATA, h.fn) as RequestMethod,
    }));
}

function bodyDto(ctor: Ctor, name: string): Function | undefined {
  const args = (Reflect.getMetadata(ROUTE_ARGS_METADATA, ctor, name) ??
    {}) as Record<string, { index: number }>;
  const entry = Object.entries(args).find(([key]) =>
    key.startsWith(`${RouteParamtypes.BODY}:`),
  );
  if (!entry) return undefined;
  const types = Reflect.getMetadata(
    'design:paramtypes',
    ctor.prototype,
    name,
  ) as Function[];
  return types[entry[1].index];
}

function validatedProperties(dto: Function): Set<string> {
  return new Set(
    getMetadataStorage()
      .getTargetValidationMetadatas(dto, '', true, false)
      .map((m) => m.propertyName),
  );
}

// OP-DEDUP-FILES: the feature 15 reserve and confirm routes are served by the
// feature 54 handlers, which carry the same durable contract.
const SURVIVING_FILE_INTAKE = ['reserve', 'confirm'].map((name) => {
  const ctor = ApiFileIssuanceController as unknown as Ctor;
  return handlers(ctor).find((h) => h.name === name)!;
});
const mutations = [
  ...IN_SCOPE.flatMap((ctor) =>
    handlers(ctor)
      .filter((h) => EFFECTFUL.has(h.method))
      .map((h) => ({ ctor, ...h })),
  ),
  ...SURVIVING_FILE_INTAKE.map((h) => ({
    ctor: ApiFileIssuanceController as unknown as Ctor,
    ...h,
  })),
];

describe('FR-016 durable idempotency/effect contract', () => {
  it('covers at least the eleven declared feature-15 mutations', () => {
    expect(mutations.length).toBeGreaterThanOrEqual(11);
  });

  it.each(mutations.map((m) => [`${m.ctor.name}.${m.name}`, m] as const))(
    '%s declares the contract, its guard and a validated intent_id',
    (_label, m) => {
      const contract = Reflect.getMetadata(DURABLE_MUTATION_KEY, m.fn) as
        DurableMutationContract | undefined;
      expect(contract).toBeDefined();
      const guards = (Reflect.getMetadata(GUARDS_METADATA, m.fn) ??
        []) as unknown[];
      expect(guards).toContain(DurableMutationContractGuard);

      const skipped = Reflect.getMetadata(SKIP_IDEMPOTENCY_KEY, m.fn) === true;
      // INTERCEPTOR routes are served by the shared interceptor; only an
      // INTENT_ONLY route (credential-bearing response, FR-007) may skip it.
      expect(skipped).toBe(contract!.mode === 'INTENT_ONLY');

      const dto = bodyDto(m.ctor, m.name);
      expect(dto).toBeDefined();
      expect(validatedProperties(dto!).has('intent_id')).toBe(true);

      expect(
        DURABLE_PROCESS_EXTERNAL_EFFECTS[contract!.catalogueOperationId],
      ).toBeDefined();
    },
  );

  it('keeps the shared interceptor registered globally (one store, no second interceptor)', () => {
    const appModule = fs.readFileSync(
      path.join(__dirname, '..', '..', 'app.module.ts'),
      'utf8',
    );
    expect(appModule).toMatch(
      /provide:\s*APP_INTERCEPTOR,\s*useClass:\s*IdempotencyInterceptor/,
    );
    for (const m of mutations) {
      expect(Reflect.getMetadata('__interceptors__', m.fn) ?? []).not.toContain(
        IdempotencyInterceptor,
      );
    }
  });

  it('documents every excluded machine route, which carries no caller contract', () => {
    const excluded: Record<string, Ctor> = {
      FileScanResultController: FileScanResultController as unknown as Ctor,
      FilesCleanupController: FilesCleanupController as unknown as Ctor,
    };
    expect(
      Array.from(DURABLE_PROCESS_CONTRACT_EXCLUSIONS).length,
    ).toBeGreaterThan(0);
    for (const ex of DURABLE_PROCESS_CONTRACT_EXCLUSIONS) {
      const fn = excluded[ex.controller].prototype[ex.handler] as object;
      expect(typeof fn).toBe('function');
      expect(Reflect.getMetadata(DURABLE_MUTATION_KEY, fn)).toBeUndefined();
      expect(ex.reason.length).toBeGreaterThan(40);
    }
  });

  it('declares no external effect without the pre-attempt path', () => {
    expect(
      Object.values(DURABLE_PROCESS_EXTERNAL_EFFECTS).length,
    ).toBeGreaterThan(0);
    for (const effect of Object.values(DURABLE_PROCESS_EXTERNAL_EFFECTS)) {
      if (effect.kind === 'NONE')
        expect(effect.reason.length).toBeGreaterThan(10);
      else expect(effect.operation).toMatch(/\S/);
    }
  });
});

describe('FR-016 DurableMutationContractGuard', () => {
  const guard = new DurableMutationContractGuard(new Reflector());
  const ctx = (
    handler: object,
    headers: Record<string, string>,
    body: unknown,
  ) =>
    ({
      getHandler: () => handler,
      getClass: () => AnnouncementVersionsController,
      switchToHttp: () => ({ getRequest: () => ({ headers, body }) }),
    }) as unknown as ExecutionContext;
  const publish = AnnouncementVersionsController.prototype.publish;
  // OP-DEDUP-FILES: POST /files/reservations is served by the feature 54 handler,
  // which keeps the feature 15 INTENT_ONLY durable contract.
  const reserve = ApiFileIssuanceController.prototype.reserve;
  const INTENT = '7f1c2a8e-4b3d-4c5e-8f6a-1b2c3d4e5f60';

  function codeOf(fn: () => unknown): string | undefined {
    try {
      fn();
    } catch (err) {
      return err instanceof DomainException ? err.code : 'other';
    }
    return undefined;
  }

  it('refuses a mutation without a UUID intent_id', () => {
    expect(
      codeOf(() =>
        guard.canActivate(ctx(publish, { 'idempotency-key': 'k' }, {})),
      ),
    ).toBe(ErrorCode.IDEMPOTENCY_INTENT_REQUIRED);
    expect(
      codeOf(() =>
        guard.canActivate(
          ctx(publish, { 'idempotency-key': 'k' }, { intent_id: 'nope' }),
        ),
      ),
    ).toBe(ErrorCode.IDEMPOTENCY_INTENT_REQUIRED);
  });

  it('refuses an INTERCEPTOR mutation without an Idempotency-Key', () => {
    expect(
      codeOf(() => guard.canActivate(ctx(publish, {}, { intent_id: INTENT }))),
    ).toBe(ErrorCode.IDEMPOTENCY_KEY_REQUIRED);
  });

  it('accepts the legacy X-Idempotency-Key and an INTENT_ONLY route without a key', () => {
    expect(
      guard.canActivate(
        ctx(publish, { 'x-idempotency-key': 'k' }, { intent_id: INTENT }),
      ),
    ).toBe(true);
    expect(guard.canActivate(ctx(reserve, {}, { intent_id: INTENT }))).toBe(
      true,
    );
  });
});

describe('FR-016 replay through the shared interceptor', () => {
  type Row = { response: unknown; expires_at: Date };
  const store = new Map<string, Row>();
  const P2002 = Object.assign(new Error('unique'), { code: 'P2002' });
  const prisma = {
    idempotency_keys: {
      create: jest.fn(({ data }: { data: Row & { key: string } }) => {
        if (store.has(data.key)) return Promise.reject(P2002);
        store.set(data.key, {
          response: data.response,
          expires_at: data.expires_at,
        });
        return Promise.resolve({});
      }),
      findFirst: jest.fn(({ where }: { where: { key: string } }) =>
        Promise.resolve(store.get(where.key) ?? null),
      ),
      update: jest.fn(
        ({ where, data }: { where: { key: string }; data: Row }) => {
          store.set(where.key, { ...store.get(where.key)!, ...data });
          return Promise.resolve({});
        },
      ),
      updateMany: jest.fn(() => Promise.resolve({ count: 0 })),
      deleteMany: jest.fn(() => Promise.resolve({ count: 0 })),
    },
  } as unknown as PrismaService;
  const interceptor = new IdempotencyInterceptor(prisma, new Reflector());
  const publish = AnnouncementVersionsController.prototype.publish;

  const ctx = (body: unknown, handler: object = publish) =>
    ({
      getHandler: () => handler,
      getClass: () => AnnouncementVersionsController,
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'POST',
          path: '/api/v1/announcements',
          headers: { 'idempotency-key': 'intent-key-1' },
          user: { sub: 'user-1', tenant_id: 'tenant-1' },
          body,
          query: {},
          params: {},
        }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => store.clear());

  it('replays the stored response for the same body and refuses a different body', async () => {
    const handle = jest.fn(() => of({ id: 'version-1' }));
    const next: CallHandler = { handle };
    const body = {
      intent_id: '7f1c2a8e-4b3d-4c5e-8f6a-1b2c3d4e5f60',
      title: 'A',
    };

    await expect(
      lastValueFrom(interceptor.intercept(ctx(body), next)),
    ).resolves.toEqual({
      id: 'version-1',
    });
    await expect(
      lastValueFrom(interceptor.intercept(ctx(body), next)),
    ).resolves.toEqual({
      id: 'version-1',
    });
    expect(handle).toHaveBeenCalledTimes(1);

    await expect(
      lastValueFrom(interceptor.intercept(ctx({ ...body, title: 'B' }), next)),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(handle).toHaveBeenCalledTimes(1);
  });

  it('binds the stored fingerprint to the catalogue operation id', async () => {
    const next: CallHandler = { handle: () => of({ id: 'v' }) };
    const body = { intent_id: '7f1c2a8e-4b3d-4c5e-8f6a-1b2c3d4e5f60' };
    const fingerprint = () =>
      ([...store.values()][0].response as { requestFingerprint: string })
        .requestFingerprint;

    await lastValueFrom(interceptor.intercept(ctx(body), next));
    const declared = fingerprint();
    store.clear();
    await lastValueFrom(
      interceptor.intercept(
        ctx(body, function undeclared() {}),
        next,
      ),
    );
    // The same key and body on a handler without the declaration digests
    // differently: the operation id is part of the binding.
    expect(fingerprint()).not.toBe(declared);
  });
});
