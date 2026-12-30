import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../common/errors/error-codes';
import { isProvenNoEffect } from '../common/errors/proven-no-effect-conflict.exception';
import { EnrollmentsBulkController } from '../enrollments/enrollments-bulk.controller';
import {
  admitLegacyProgressionRequest,
  LegacyProgressionReleaseGuard,
} from '../enrollments/legacy-progression-release.guard';
import { StudentsLifecycleController } from '../students/students-lifecycle.controller';
import {
  LearnerMembershipOperationGuard,
  LegacyMembershipTransitionGuard,
} from './learner-membership-operation.guard';
import {
  ENABLED_LEARNER_MEMBERSHIP_OPERATIONS,
  LEARNER_MEMBERSHIP_OPERATION_IDS,
  LEARNER_MEMBERSHIP_OPERATION_KEY,
  LearnerMembershipOperationId,
} from './learner-membership-operations';
import { ProgressionBatchesController } from './progression-batches.controller';
import { ProgressionDecisionsController } from './progression-decisions.controller';
import { TransfersController } from './transfers.controller';

/** FR-005 (BP-RELEASE-AC-001): no feature-22 row has a reachable success path. */
function contextFor(
  operation: LearnerMembershipOperationId | undefined,
  body: unknown = {},
): ExecutionContext {
  const handler = () => undefined;
  if (operation)
    Reflect.defineMetadata(
      LEARNER_MEMBERSHIP_OPERATION_KEY,
      operation,
      handler,
    );
  return {
    getHandler: () => handler,
    getClass: () => class Unmarked {},
    switchToHttp: () => ({ getRequest: () => ({ body }) }),
  } as unknown as ExecutionContext;
}

describe('FR-005 release-profile gate for learner membership', () => {
  it('admits no feature-22 operation in the compiled profile', () => {
    expect(ENABLED_LEARNER_MEMBERSHIP_OPERATIONS.size).toBe(0);
  });

  it.each(
    LEARNER_MEMBERSHIP_OPERATION_IDS.filter((id) => !id.startsWith('LEGACY_')),
  )(
    'answers RELEASE.OPERATION.DISABLED for %s before any domain read',
    (operation) => {
      const guard = new LearnerMembershipOperationGuard(
        new Reflector(),
        ENABLED_LEARNER_MEMBERSHIP_OPERATIONS,
      );
      expect(() => guard.canActivate(contextFor(operation))).toThrow(
        expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
      );
    },
  );

  it('refuses a handler that declares no operation id (no implicit admit)', () => {
    const guard = new LearnerMembershipOperationGuard(
      new Reflector(),
      new Set(LEARNER_MEMBERSHIP_OPERATION_IDS),
    );
    expect(() => guard.canActivate(contextFor(undefined))).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
  });

  it('only an admitted id passes, so enabling is a profile change and not a client flag', () => {
    const guard = new LearnerMembershipOperationGuard(
      new Reflector(),
      new Set(['PROGRESSION_DECISION_RECORD']),
    );
    expect(
      guard.canActivate(
        contextFor('PROGRESSION_DECISION_RECORD', { enabled: true }),
      ),
    ).toBe(true);
    expect(() =>
      guard.canActivate(contextFor('TRANSFER_OPEN', { enabled: true })),
    ).toThrow();
  });

  const legacyContext = (method: string, path: string, body: unknown = {}) =>
    ({
      getType: () => 'http',
      switchToHttp: () => ({
        getRequest: () => ({ method, route: { path }, body }),
      }),
    }) as unknown as ExecutionContext;

  it.each([
    ['POST', '/api/v1/enrollments/promote'],
    ['POST', '/api/v1/enrollments/batch-promote'],
    ['POST', '/api/v1/enrollments/:id/transfer'],
    ['POST', '/api/v1/enrollments/:id/complete'],
  ])('disables the legacy route %s %s at the server', (method, path) => {
    expect(() =>
      new LegacyMembershipTransitionGuard().canActivate(
        legacyContext(method, path),
      ),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
  });

  it.each(['graduated', 'Transferred', 'promoted', 'completed', 'alumni'])(
    'refuses a legacy student status write of %s',
    (status) => {
      expect(() =>
        new LegacyMembershipTransitionGuard().canActivate(
          legacyContext('PATCH', '/api/v1/students/:id/status', { status }),
        ),
      ).toThrow(
        expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
      );
    },
  );

  it('leaves withdrawal, ordinary status values and unrelated routes alone', () => {
    const guard = new LegacyMembershipTransitionGuard();
    expect(
      guard.canActivate(
        legacyContext('PATCH', '/api/v1/students/:id/status', {
          status: 'withdrawn',
        }),
      ),
    ).toBe(true);
    expect(
      guard.canActivate(
        legacyContext('PATCH', '/api/v1/students/:id/status', {
          status: 'active',
        }),
      ),
    ).toBe(true);
    expect(
      guard.canActivate(
        legacyContext('POST', '/api/v1/enrollments/:id/withdraw'),
      ),
    ).toBe(true);
    expect(
      guard.canActivate(legacyContext('GET', '/api/v1/enrollments/promote')),
    ).toBe(true);
  });

  it('marks every feature-22 route handler with an operation id', () => {
    for (const controller of [
      ProgressionDecisionsController,
      ProgressionBatchesController,
      TransfersController,
    ]) {
      const handlers = Object.getOwnPropertyNames(controller.prototype).filter(
        (name) => name !== 'constructor',
      );
      expect(Array.from(handlers).length).toBeGreaterThan(0);
      for (const name of handlers) {
        const handler = (
          controller.prototype as unknown as Record<string, () => unknown>
        )[name];
        expect(
          Reflect.getMetadata(LEARNER_MEMBERSHIP_OPERATION_KEY, handler),
        ).toBeDefined();
      }
    }
  });
});

describe('FR-005 legacy progression routes carry the per-handler release guard', () => {
  const guardsOf = (handler: unknown) =>
    (Reflect.getMetadata('__guards__', handler as object) ?? []) as unknown[];

  it('binds LegacyProgressionReleaseGuard to the legacy promote, batch-promote and status handlers', () => {
    expect(guardsOf(EnrollmentsBulkController.prototype.promote)).toContain(
      LegacyProgressionReleaseGuard,
    );
    expect(
      guardsOf(EnrollmentsBulkController.prototype.batchPromote),
    ).toContain(LegacyProgressionReleaseGuard);
    const statusGuards = guardsOf(
      StudentsLifecycleController.prototype.updateStatus,
    );
    // Listed before the school-scope guard so no domain read happens first.
    expect(statusGuards[0]).toBe(LegacyProgressionReleaseGuard);
  });

  it('leaves the non-transition handlers of those controllers unguarded by it', () => {
    expect(
      guardsOf(EnrollmentsBulkController.prototype.bulkEnroll),
    ).not.toContain(LegacyProgressionReleaseGuard);
    expect(
      guardsOf(StudentsLifecycleController.prototype.update),
    ).not.toContain(LegacyProgressionReleaseGuard);
  });

  it.each([
    ['POST', '/api/v1/enrollments/promote', {}],
    ['POST', '/api/v1/enrollments/batch-promote', {}],
    ['POST', '/api/v1/enrollments/:id/transfer', {}],
    ['POST', '/api/v1/enrollments/:id/complete', {}],
    ['PATCH', '/api/v1/students/:id/status', { status: 'graduated' }],
    ['PATCH', '/api/v1/students/:id/status', { status: 'transferred' }],
  ])(
    'answers 404 RELEASE.OPERATION.DISABLED for %s %s, proven to have no effect',
    (method, path, body) => {
      let thrown: unknown;
      try {
        admitLegacyProgressionRequest({ method, route: { path }, body });
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
      });
      expect((thrown as { getStatus: () => number }).getStatus()).toBe(404);
      expect(isProvenNoEffect(thrown)).toBe(true);
    },
  );

  it('passes ordinary student status values and fails closed on an unrecognised route', () => {
    expect(
      admitLegacyProgressionRequest({
        method: 'PATCH',
        route: { path: '/students/:id/status' },
        body: { status: 'withdrawn' },
      }),
    ).toBe(true);
    expect(
      admitLegacyProgressionRequest({
        method: 'PATCH',
        body: { status: 'suspended' },
      }),
    ).toBe(true);
    expect(() =>
      admitLegacyProgressionRequest({
        method: 'POST',
        route: { path: '/enrollments/unknown' },
      }),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
  });

  it('would admit a legacy route only through the release-profile set, never a body flag', () => {
    const request = {
      method: 'POST',
      route: { path: '/enrollments/promote' },
      body: { enabled: true },
    };
    expect(() => admitLegacyProgressionRequest(request)).toThrow();
    expect(
      admitLegacyProgressionRequest(
        request,
        new Set(['LEGACY_ENROLLMENT_PROMOTE']),
      ),
    ).toBe(true);
  });
});
