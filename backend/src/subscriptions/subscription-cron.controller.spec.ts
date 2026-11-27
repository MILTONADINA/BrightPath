import 'reflect-metadata';
import { readFileSync } from 'fs';
import { join } from 'path';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { CronOperationAdmissionGuard } from '../common/guards/cron-operation-admission.guard';
import { DomainException } from '../common/errors/domain.exception';
import { makeTx, SUB_ID } from './lifecycle/saas-lifecycle-fixture.spec-helper';
import { SaasRenewalService } from './lifecycle/saas-renewal.service';
import * as catalogue from './release/release-operation-catalogue';
import { CATALOGUE_OPERATION_KEY } from './release/release-operation.decorator';
import { ReleaseOperationGuard } from './release/release-operation.guard';
import {
  SUBSCRIPTION_LIFECYCLE_CRON_OPERATION,
  SubscriptionCronController,
} from './subscription-cron.controller';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';

// The lifecycle run's last step (principal transfers) has its own spec; it is
// isolated so the recorded run below sees every billing model it touches.
jest.mock('../organization/principal-transfer-transition.helper', () => ({
  activateDuePrincipalTransfers: jest.fn(async () => undefined),
}));

const admitted = { admitted: true, refusals: [] };

function cronContext(): ExecutionContext {
  return {
    getHandler: () => SubscriptionCronController.prototype.run,
    getClass: () => SubscriptionCronController,
    switchToHttp: () => ({ getRequest: () => ({}) }),
  } as unknown as ExecutionContext;
}

/** Serializes interactive transactions the way SERIALIZABLE isolation would. */
function serialize(f: ReturnType<typeof makeTx>) {
  let chain: Promise<unknown> = Promise.resolve();
  f.prisma.$transaction = jest.fn((fn: (t: typeof f.tx) => unknown) => {
    const run = chain.then(() => fn(f.tx));
    chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }) as unknown as typeof f.prisma.$transaction;
}

const renewal = (intentId: string) => ({
  intent_id: intentId,
  base_version: 3,
  term_no: 1,
  starts_at: '2027-01-31T00:00:00.000Z',
  ends_at: '2027-02-28T00:00:00.000Z',
  plan_version_id: 'plan-v1',
  price_version_id: 'price-v1',
  currency: 'KES',
  amount: '1500.00',
  method: 'manual' as const,
});

describe('SubscriptionCronController', () => {
  let controller: SubscriptionCronController;
  const handleExpiration = jest.fn();

  beforeEach(async () => {
    jest.restoreAllMocks();
    handleExpiration.mockReset().mockResolvedValue(undefined);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SubscriptionCronController],
      providers: [
        {
          provide: SubscriptionLifecycleService,
          useValue: { handleExpiration },
        },
      ],
    })
      .overrideGuard(CronSecretGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(SubscriptionCronController);
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('US-93.2 / FR-003 is bound to its own catalogue operation behind the cron secret, the release gate, then the F95 cron admission', () => {
    expect(
      Reflect.getMetadata(
        CATALOGUE_OPERATION_KEY,
        SubscriptionCronController.prototype.run,
      ),
    ).toBe('saas.subscription.lifecycle_cron');
    expect(
      Reflect.getMetadata(GUARDS_METADATA, SubscriptionCronController),
    ).toEqual([
      CronSecretGuard,
      ReleaseOperationGuard,
      // Feature 95 FR-006: per-profile cron admission; both admissions hold.
      CronOperationAdmissionGuard,
    ]);
    expect(
      catalogue.findBinding(SUBSCRIPTION_LIFECYCLE_CRON_OPERATION),
    ).toMatchObject({
      group: 'SAAS',
      method: 'GET',
      path: '/internal/cron/subscription-lifecycle',
      prototype: false,
    });
  });

  it('US-93.2 / FR-003 the HTTP gate denies the trigger while the profile disables the row', () => {
    const guard = new ReleaseOperationGuard(new Reflector());
    let thrown: unknown;
    try {
      guard.canActivate(cronContext());
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    expect((thrown as DomainException).code).toBe('RELEASE.OPERATION.DISABLED');
  });

  it('US-93.2 / FR-003 run() itself refuses in the active profile, so the CLI path is denied too', async () => {
    await expect(controller.run()).rejects.toMatchObject({
      code: 'RELEASE.OPERATION.DISABLED',
    });
    expect(handleExpiration).not.toHaveBeenCalled();
  });

  it('runs the lifecycle check and returns ok once the profile admits the operation', async () => {
    jest.spyOn(catalogue, 'admitOperation').mockReturnValue(admitted);
    const result = await controller.run();
    expect(handleExpiration).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ ok: true });
  });

  it('SubscriptionCronController BP-SAAS-RENEW-AC-001 creates at most one term and one reconcilable collection intent under concurrent renewals', async () => {
    // The trigger has no path to the renewal store: its only dependency is the
    // lifecycle service, and neither it nor the controller touches terms,
    // collection intents or the renewal service.
    expect(
      Reflect.getMetadata('design:paramtypes', SubscriptionCronController),
    ).toEqual([SubscriptionLifecycleService]);
    for (const src of [
      readFileSync(join(__dirname, 'subscription-cron.controller.ts'), 'utf8'),
      readFileSync(
        join(__dirname, 'subscription-lifecycle.service.ts'),
        'utf8',
      ),
    ]) {
      expect(src).not.toMatch(/subscription_terms|collection_intents/);
      expect(src).not.toMatch(/SaasRenewalService/);
    }

    // Two concurrent cron fires and two concurrent schedulers renewing the
    // same due term converge on exactly one term and one collection intent.
    jest.spyOn(catalogue, 'admitOperation').mockReturnValue(admitted);
    const f = makeTx();
    serialize(f);
    const renewals = new SaasRenewalService(
      f.prisma as unknown as PrismaService,
      f.audit as unknown as AuditService,
    );
    const actor = { userId: null, kind: 'job' as const };
    const [, , first, second] = await Promise.all([
      controller.run(),
      controller.run(),
      renewals.renew(
        SUB_ID,
        renewal('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
        actor,
      ),
      renewals.renew(
        SUB_ID,
        renewal('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
        actor,
      ),
    ]);
    expect(handleExpiration).toHaveBeenCalledTimes(2);
    expect(f.terms).toHaveLength(1);
    expect(f.intents).toHaveLength(1);
    expect(f.tx.subscription_terms.create).toHaveBeenCalledTimes(1);
    expect(f.tx.collection_intents.create).toHaveBeenCalledTimes(1);
    expect(second.term.id).toBe(first.term.id);
    expect(second.collection_intent.id).toBe(first.collection_intent.id);
    expect(f.intents[0]).toMatchObject({ status: 'pending' });
    expect(f.intents[0].effect_id).toEqual(expect.any(String));
  });

  it('BP-SAAS-RENEW-AC-001 behaviour: a real cron run through the real lifecycle service touches no term or collection intent', async () => {
    jest.spyOn(catalogue, 'admitOperation').mockReturnValue(admitted);
    const touched = new Set<string>();
    const db = {
      tenant_subscription: {
        count: jest.fn().mockResolvedValue(0),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const recorded = new Proxy(db, {
      get(target, key, receiver) {
        if (typeof key === 'string') touched.add(key);
        return Reflect.get(target, key, receiver);
      },
    });
    const lifecycle = new SubscriptionLifecycleService(
      recorded as never,
      {} as never,
      {
        invalidateSubscriptionCaches: jest.fn().mockResolvedValue(undefined),
      } as never,
      {} as never,
    );
    const cron = new SubscriptionCronController(lifecycle);
    await expect(cron.run()).resolves.toEqual({ ok: true });
    expect(touched.has('tenant_subscription')).toBe(true);
    expect(
      [...touched].filter((name) =>
        /subscription_terms|collection_intents/.test(name),
      ),
    ).toEqual([]);
  });
});
