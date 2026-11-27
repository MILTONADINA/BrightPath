import { ExecutionContext, HttpException } from '@nestjs/common';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  COUNSELING_OPERATION_KEY,
  CounselingProfileGuard,
  ENABLED_COUNSELING_OPERATIONS,
} from './counseling-profile.guard';
import { CounselingActionsController } from './counseling-actions.controller';
import { CounselingQueriesController } from './counseling-queries.controller';
import { CounselingController } from './counseling.controller';
import { CounselingModule } from './counseling.module';
import { WelfareRecordsController } from './welfare-records.controller';

/**
 * FR-009: until an accepted release profile enables a counseling operation, the
 * guard denies every compiled-but-not-enabled operation, before any domain read.
 * Covers every controller the counseling module registers, new and legacy.
 */
const TENANT = '10000000-0000-4000-8000-000000009001';
const ACTOR = '30000000-0000-4000-8000-000000009001';

type Ctor = new (...args: never[]) => unknown;

const controllers = Reflect.getMetadata(
  'controllers',
  CounselingModule,
) as Ctor[];

const LEGACY: Ctor[] = [
  CounselingController,
  CounselingQueriesController,
  CounselingActionsController,
  WelfareRecordsController,
];

function routedHandlers(controller: Ctor): [string, object][] {
  const proto = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(proto)
    .filter((name) => name !== 'constructor')
    .map((name) => [name, proto[name]] as [string, unknown])
    .filter(
      (entry): entry is [string, object] =>
        typeof entry[1] === 'function' &&
        Reflect.getMetadata(PATH_METADATA, entry[1]) !== undefined,
    );
}

function contextFor(controller: Ctor, handler: object, body?: unknown) {
  const request = { user: { sub: ACTOR, tenant_id: TENANT }, body };
  return {
    getHandler: () => handler,
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

function realGuard() {
  const audit = { log: jest.fn() };
  const guard = new CounselingProfileGuard(
    new Reflector(),
    audit as unknown as AuditService,
  );
  return { guard, audit };
}

describe('FR-009: the release profile denies every compiled-but-not-enabled counseling operation', () => {
  it('the active profile enables no counseling operation', () => {
    expect(ENABLED_COUNSELING_OPERATIONS.size).toBe(0);
  });

  it('the module registers the legacy controllers and the new case-scoped ones', () => {
    for (const legacy of LEGACY) expect(controllers).toContain(legacy);
    expect(controllers.length).toBeGreaterThan(LEGACY.length);
  });

  it('every counseling controller declares an operation id and runs CounselingProfileGuard right after authentication, before any authority guard', () => {
    expect(Array.from(controllers).length).toBeGreaterThan(0);
    for (const controller of controllers) {
      const guards = (Reflect.getMetadata(GUARDS_METADATA, controller) ??
        []) as unknown[];
      expect({
        controller: controller.name,
        first: guards.slice(0, 2),
      }).toEqual({
        controller: controller.name,
        first: [SupabaseGuard, CounselingProfileGuard],
      });
      expect(Reflect.getMetadata(COUNSELING_OPERATION_KEY, controller)).toMatch(
        /^counseling\./,
      );
    }
  });

  it('every routed handler of every counseling controller is denied with 404 RELEASE.OPERATION.DISABLED', () => {
    let checked = 0;
    for (const controller of controllers) {
      for (const [name, handler] of routedHandlers(controller)) {
        const { guard, audit } = realGuard();
        let thrown: unknown;
        try {
          guard.canActivate(
            contextFor(controller, handler, { body: 'private note text' }),
          );
        } catch (error) {
          thrown = error;
        }
        expect({ route: `${controller.name}.${name}`, denied: thrown }).toEqual(
          {
            route: `${controller.name}.${name}`,
            denied: expect.any(HttpException),
          },
        );
        const http = thrown as HttpException;
        expect(http.getStatus()).toBe(404);
        expect(http.getResponse()).toEqual({
          statusCode: 404,
          error: 'Not Found',
          code: ErrorCode.RELEASE_OPERATION_DISABLED,
          message:
            'This operation is not enabled by the active release profile.',
        });
        // FR-008 owns the full fact shape; FR-009 needs the attributed denial.
        expect(audit.log).toHaveBeenCalledWith(
          expect.objectContaining({
            tenantId: TENANT,
            userId: ACTOR,
            resourceType: 'CounselingOperation',
            changes: expect.objectContaining({
              scope: 'profile_denied',
              operation: Reflect.getMetadata(
                COUNSELING_OPERATION_KEY,
                controller,
              ),
            }),
          }),
        );
        expect(JSON.stringify(audit.log.mock.calls)).not.toContain(
          'private note text',
        );
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(controllers.length);
  });

  it('the denial happens before any domain read: the guard has no data dependency', () => {
    const params = (Reflect.getMetadata(
      'design:paramtypes',
      CounselingProfileGuard,
    ) ?? []) as unknown[];
    expect(params).not.toContain(PrismaService);
    expect(params).toEqual([Reflector, AuditService]);
  });

  it('the denial short-circuits the handler: a compiled handler is never invoked when the profile refuses', () => {
    const { guard } = realGuard();
    const domainRead = jest.fn();
    const pipeline = (controller: Ctor, handler: object) => {
      guard.canActivate(contextFor(controller, handler));
      domainRead();
    };
    for (const controller of controllers) {
      for (const [, handler] of routedHandlers(controller)) {
        expect(() => pipeline(controller, handler)).toThrow(HttpException);
      }
    }
    expect(domainRead).not.toHaveBeenCalled();
  });

  it('only a profile entry admits an operation: adding the declared id admits it, removing it denies again', () => {
    const controller = controllers[0];
    const [, handler] = routedHandlers(controller)[0];
    const operation = Reflect.getMetadata(
      COUNSELING_OPERATION_KEY,
      controller,
    ) as string;
    const mutable = ENABLED_COUNSELING_OPERATIONS as Set<string>;
    const { guard } = realGuard();
    try {
      mutable.add(operation);
      expect(guard.canActivate(contextFor(controller, handler))).toBe(true);
    } finally {
      mutable.delete(operation);
    }
    expect(() => guard.canActivate(contextFor(controller, handler))).toThrow(
      HttpException,
    );
    expect(ENABLED_COUNSELING_OPERATIONS.size).toBe(0);
  });
});
