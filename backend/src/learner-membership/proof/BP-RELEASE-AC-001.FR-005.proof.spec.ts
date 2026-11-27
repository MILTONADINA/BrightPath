import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../../common/errors/error-codes';
import { admitLegacyProgressionRequest } from '../../enrollments/legacy-progression-release.guard';
import {
  ENABLED_LEARNER_MEMBERSHIP_OPERATIONS,
  LEARNER_MEMBERSHIP_OPERATION_IDS,
  LEARNER_MEMBERSHIP_OPERATION_KEY,
  LearnerMembershipOperationId,
} from '../learner-membership-operations';
import { LearnerMembershipOperationGuard } from '../learner-membership-operation.guard';
import { ProgressionBatchesController } from '../progression-batches.controller';
import { ProgressionDecisionsController } from '../progression-decisions.controller';
import { TransfersController } from '../transfers.controller';

const contextFor = (
  operation: LearnerMembershipOperationId | undefined,
  body: unknown,
): ExecutionContext => {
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
};
const disabled = expect.objectContaining({
  code: ErrorCode.RELEASE_OPERATION_DISABLED,
});

describe('feature 22 release gate', () => {
  it('BP-RELEASE-AC-001 FR-005: with no approved profile every feature 22 route is denied at the server whatever the client sends, and only a profile change admits one', () => {
    expect(ENABLED_LEARNER_MEMBERSHIP_OPERATIONS.size).toBe(0);
    const guard = new LearnerMembershipOperationGuard(
      new Reflector(),
      ENABLED_LEARNER_MEMBERSHIP_OPERATIONS,
    );
    const routed = LEARNER_MEMBERSHIP_OPERATION_IDS.filter(
      (id) => !id.startsWith('LEGACY_'),
    );
    expect(routed.length).toBeGreaterThan(0);
    for (const operation of routed) {
      // A client flag, role label or installed route never enables it.
      expect(() =>
        guard.canActivate(
          contextFor(operation, {
            enabled: true,
            role: 'admin',
            release_profile: 'ALL',
          }),
        ),
      ).toThrow(disabled);
    }
    // Every handler of the three controllers names an operation id, so none is reachable un-gated.
    const reachable = new Set<string>();
    for (const controller of [
      ProgressionDecisionsController,
      ProgressionBatchesController,
      TransfersController,
    ]) {
      const names = Object.getOwnPropertyNames(controller.prototype).filter(
        (n) => n !== 'constructor',
      );
      expect(names.length).toBeGreaterThan(0);
      for (const name of names) {
        const id = Reflect.getMetadata(
          LEARNER_MEMBERSHIP_OPERATION_KEY,
          (controller.prototype as unknown as Record<string, () => unknown>)[
            name
          ],
        );
        expect(LEARNER_MEMBERSHIP_OPERATION_IDS).toContain(id);
        reachable.add(id);
      }
    }
    for (const id of reachable)
      expect(() =>
        guard.canActivate(contextFor(id as LearnerMembershipOperationId, {})),
      ).toThrow(disabled);
    // Legacy lifecycle routes are denied too, and an unknown handler fails closed.
    for (const [method, path, body] of [
      ['POST', '/api/v1/enrollments/promote', { enabled: true }],
      ['POST', '/api/v1/enrollments/batch-promote', {}],
      ['PATCH', '/api/v1/students/:id/status', { status: 'graduated' }],
    ] as const) {
      expect(() =>
        admitLegacyProgressionRequest({ method, route: { path }, body }),
      ).toThrow(disabled);
    }
    expect(() => guard.canActivate(contextFor(undefined, {}))).toThrow(
      disabled,
    );
    // Admission comes only from the profile set passed to the guard.
    const admitting = new LearnerMembershipOperationGuard(
      new Reflector(),
      new Set(['PROGRESSION_DECISION_RECORD']),
    );
    expect(
      admitting.canActivate(contextFor('PROGRESSION_DECISION_RECORD', {})),
    ).toBe(true);
    expect(() =>
      admitting.canActivate(contextFor('TRANSFER_OPEN', { enabled: true })),
    ).toThrow(disabled);
  });
});
