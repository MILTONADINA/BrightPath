// INV-VERIFY-024-TOPOLOGY: Verifies AppModule APP_GUARD registration order puts the ADR-007 guard before the feature 39 guard.
/**
 * INV-AUTHZ-028: feature 39 release control is subordinate to ADR-007.
 *
 * Feature 39 is forced FULLY OPEN here: an established TCB, a trusted key
 * registry, an allowing key/quorum/generation decision, no PENDING global-AC
 * cell, every rehearsal admitted and every signal complete. Only the ADR-007
 * production-admission term is left as it is in this build (not accepted).
 *
 * 1. Enable path: activation and rollback still refuse, write a DENIED receipt
 *    naming ADR007_ADMISSION_NOT_ACCEPTED and never move release_control_state.
 *    The positive control (term accepted) commits, so the refusal is caused by
 *    that term alone (mutation: delete it from the preconditions helper and the
 *    first two tests fail).
 * 2. Traffic path: with an active, in-window feature 39 manifest admitting the
 *    operation, ReleaseOperationGuard passes, yet ReleaseAdmissionGuard (the
 *    ADR-007 gate, registered first) still refuses in a release-restricted
 *    runtime. Feature 39 guards can only deny; they never admit. In a
 *    restricted runtime the feature 39 guard reads no manifest at all: it
 *    denies only on an uncached emergency-disable row or a binding that is
 *    not a compiled typed catalogue entry, and otherwise defers.
 */
const flags = { accepted: false };

jest.mock('./release-control-runtime.helper', () => {
  const actual = jest.requireActual('./release-control-runtime.helper');
  return {
    ...actual,
    loadApprovedBootPolicy: () => ({}),
    loadTrustedKeyRegistry: () => new Map([['k-owner', {}]]),
    get PRODUCTION_ADMISSION_ACCEPTED() {
      return flags.accepted;
    },
  };
});
jest.mock('../common/release-tcb.helper', () => {
  const actual = jest.requireActual('../common/release-tcb.helper');
  const open = {
    activate: true,
    admit: true,
    rollback: true,
    emergency_disable: true,
    reconcile_initiated: true,
  };
  return {
    ...actual,
    establishTcb: () => ({
      established: true,
      faults: [],
      product_operations_available: true,
      disable_path_available: true,
      reconciliation_available: true,
    }),
    availableControlActions: () => open,
    decideActivation: () => ({ allow: true, denials: [] }),
  };
});
jest.mock('../common/release-global-ac.helper', () => {
  const actual = jest.requireActual('../common/release-global-ac.helper');
  return {
    ...actual,
    rowActivationBlockers: () => [],
    missingRehearsals: () => [],
    signalDefects: () => [],
  };
});

import { readFileSync } from 'fs';
import { join } from 'path';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { ReleaseControlService } from './release-control.service';
import { ReleaseDisableStateService } from './release-disable-state.service';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';

const INTENT = '3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b';

function prismaMock() {
  const prisma: Record<string, any> = {
    release_admission_receipts: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }) => ({
        id: 'r-new',
        created_at: new Date(0),
        generation: null,
        manifest_id: null,
        ...data,
      })),
    },
    release_profile_manifests: {
      findUnique: jest.fn().mockResolvedValue({
        manifest_id: 'm-1',
        generation: 1,
        signer_set: ['k-owner'],
      }),
    },
    release_control_state: {
      findUnique: jest.fn().mockResolvedValue({
        id: 1,
        active_generation: 0,
        active_manifest_id: null,
      }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
  };
  prisma.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  return prisma;
}

function build() {
  const prisma = prismaMock();
  const svc = new ReleaseControlService(
    prisma as never,
    new ReleaseDisableStateService(prisma as never),
  );
  return { svc, prisma };
}

const dto = {
  intent_id: INTENT,
  manifest_id: 'm-1',
  expected_prior_generation: 0,
};

describe('INV-AUTHZ-028 feature 39 activation is subordinate to ADR-007', () => {
  afterEach(() => {
    flags.accepted = false;
  });

  it.each(['activate', 'rollback'] as const)(
    '%s with feature 39 fully open refuses without ADR-007 admission and never moves the state row',
    async (action) => {
      const { svc, prisma } = build();
      await expect(svc[action](dto, 'op-1')).rejects.toMatchObject({
        status: 503,
      });
      expect(prisma.release_control_state.updateMany).not.toHaveBeenCalled();
      const receipt =
        prisma.release_admission_receipts.create.mock.calls[0][0].data;
      expect(receipt).toMatchObject({
        result: 'DENIED',
        reasons: ['ADR007_ADMISSION_NOT_ACCEPTED'],
      });
    },
  );

  it('positive control: the same fully open request commits once the ADR-007 term is accepted', async () => {
    flags.accepted = true;
    const { svc, prisma } = build();
    await expect(svc.activate(dto, 'op-1')).resolves.toMatchObject({
      result: 'ACTIVATED',
    });
    expect(prisma.release_control_state.updateMany).toHaveBeenCalledTimes(1);
  });
});

describe('INV-AUTHZ-028 feature 39 request-time reads never admit production traffic', () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  function httpContext(): ExecutionContext {
    class ProductController {}
    function handler() {}
    const req = { method: 'GET', route: { path: '/students' } };
    return {
      getType: () => 'http',
      getClass: () => ProductController,
      getHandler: () => handler,
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;
  }

  it('feature 39 admits the operation, yet the ADR-007 guard refuses in a restricted runtime', async () => {
    process.env.NODE_ENV = 'production';
    const reflector = new Reflector();
    const f39Admitting = {
      isDisabled: jest.fn().mockResolvedValue(false),
      isDisabledFresh: jest.fn().mockResolvedValue(false),
    };
    const catalogueAdmitting = {
      isCompiledTypedOperation: jest.fn(() => true),
      evaluate: jest.fn().mockResolvedValue({
        binding: 'ProductController.handler',
        verdict: {
          allow: true,
          catalogue_operation_id: 'students.list',
          operation_class: 'READ',
          via: 'MANIFEST',
        },
      }),
    };
    const f39 = new ReleaseOperationGuard(
      reflector,
      f39Admitting as never,
      catalogueAdmitting as never,
    );
    await expect(f39.canActivate(httpContext())).resolves.toBe(true);

    // ADR-007 gate absent (no admitted signed manifest wired): blanket refusal.
    expect(() =>
      new ReleaseAdmissionGuard(reflector).canActivate(httpContext()),
    ).toThrow(expect.objectContaining({ status: 503 }));
    // ADR-007 gate present and refusing: its refusal stands.
    const adr007Refusing = {
      admitRestricted: jest
        .fn()
        .mockRejectedValue(Object.assign(new Error('x'), { status: 503 })),
    };
    const guard = new ReleaseAdmissionGuard(
      reflector,
      undefined,
      undefined,
      adr007Refusing as never,
    );
    await expect(guard.canActivate(httpContext())).rejects.toMatchObject({
      status: 503,
    });
  });

  it('the ADR-007 guard has no feature 39 input and is registered before the feature 39 guard', () => {
    const guardSource = readFileSync(
      join(__dirname, '../common/guards/release-admission.guard.ts'),
      'utf8',
    );
    expect(guardSource).not.toMatch(
      /release-control|release-catalogue|release_control_state|release_profile_manifests/,
    );
    const app = readFileSync(join(__dirname, '../app.module.ts'), 'utf8');
    const adr007 = app.indexOf(
      '{ provide: APP_GUARD, useClass: ReleaseAdmissionGuard }',
    );
    const f39 = app.indexOf(
      '{ provide: APP_GUARD, useClass: ReleaseOperationGuard }',
    );
    expect(adr007).toBeGreaterThan(-1);
    expect(f39).toBeGreaterThan(adr007);
  });
});
