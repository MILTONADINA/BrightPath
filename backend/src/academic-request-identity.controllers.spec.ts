import 'reflect-metadata';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { AcademicController } from './academic.controller';
import { AcademicYearCreateController } from './academic/academic-year-create.controller';
import { AcademicCoursesController } from './academic-courses.controller';
import { AcademicGradeLevelsController } from './academic-grade-levels.controller';
import { AcademicProgramsCoursesController } from './academic-programs-courses.controller';
import { AcademicTermsController } from './academic-terms.controller';

/**
 * Fail-closed request identity for the root academic controllers: a request
 * without a tenant must be refused with 403 before any service (Prisma runs as
 * service_role and bypasses RLS) is touched. It must never be coerced to ''.
 */
type Ctor = new (...deps: unknown[]) => object;
type Case = [ctrl: Ctor, handler: string];

/** Every property access yields another stub; any call fails the test. */
function strictStub(): unknown {
  const fail = (): never => {
    throw new Error('service must not be called without request identity');
  };
  return new Proxy(fail, { get: () => strictStub(), apply: fail });
}

function build(ctrl: Ctor): object {
  const deps = (Reflect.getMetadata('design:paramtypes', ctrl) ??
    []) as unknown[];
  return new ctrl(...deps.map(() => strictStub()));
}

/** Arguments with `request` ONLY in the @Req()/@Request() slot. */
function argsWith(ctrl: Ctor, handler: string, request: object): unknown[] {
  const meta = Reflect.getMetadata(ROUTE_ARGS_METADATA, ctrl, handler) as
    Record<string, { index: number }> | undefined;
  const key = Object.keys(meta ?? {}).find((k) =>
    k.startsWith(`${RouteParamtypes.REQUEST}:`),
  );
  if (!meta || !key) throw new Error(`${handler} has no @Req() slot`);
  const size = Math.max(...Object.values(meta).map((m) => m.index)) + 1;
  const args: unknown[] = Array.from({ length: size }, () => undefined);
  for (const [k, { index }] of Object.entries(meta)) {
    if (k.startsWith(`${RouteParamtypes.BODY}:`)) args[index] = {};
  }
  args[meta[key].index] = request;
  return args;
}

function invoke(ctrl: Ctor, handler: string, request: object) {
  const fn = (ctrl.prototype as Record<string, unknown>)[handler] as (
    ...a: unknown[]
  ) => unknown;
  return Promise.resolve().then(() =>
    Reflect.apply(fn, build(ctrl), argsWith(ctrl, handler, request)),
  );
}

const label = ([ctrl, handler]: Case) => `${ctrl.name}.${handler}`;

/** Handlers that read the tenant: refuse with 403 when absent. */
const TENANT_CASES: Case[] = [
  [AcademicYearCreateController as Ctor, 'createYear'],
  [AcademicController, 'findOneYear'],
  [AcademicController, 'updateYear'],
  [AcademicController, 'removeYear'],
  [AcademicTermsController, 'createTerm'],
  [AcademicTermsController, 'findOneTerm'],
  [AcademicTermsController, 'updateTerm'],
  [AcademicTermsController, 'removeTerm'],
  [AcademicCoursesController, 'findOneCourse'],
  [AcademicCoursesController, 'updateCourse'],
  [AcademicCoursesController, 'removeCourse'],
  [AcademicGradeLevelsController, 'findOneGradeLevel'],
  [AcademicGradeLevelsController, 'updateGradeLevel'],
  [AcademicGradeLevelsController, 'removeGradeLevel'],
  [AcademicProgramsCoursesController, 'findOneProgram'],
  [AcademicProgramsCoursesController, 'updateProgram'],
  [AcademicProgramsCoursesController, 'removeProgram'],
];

describe('academic root controllers request identity', () => {
  it.each(TENANT_CASES.map((c) => [label(c), ...c] as const))(
    '%s is a routed handler',
    (_name, ctrl, handler) => {
      const fn = (ctrl.prototype as Record<string, unknown>)[handler] as object;
      expect(Reflect.getMetadata(PATH_METADATA, fn)).toBeDefined();
      expect(Reflect.getMetadata(METHOD_METADATA, fn)).toBeDefined();
    },
  );

  it.each(TENANT_CASES.map((c) => [label(c), ...c] as const))(
    '%s refuses a request without a tenant with 403',
    async (_name, ctrl, handler) => {
      await expect(
        invoke(ctrl, handler, {
          organizationScope: { tenantWide: true },
          user: { sub: 'actor-1' },
        }),
      ).rejects.toMatchObject({
        status: 403,
        message: 'Tenant context required',
      });
    },
  );

  it.each(TENANT_CASES.map((c) => [label(c), ...c] as const))(
    '%s refuses a request with an empty tenant with 403',
    async (_name, ctrl, handler) => {
      await expect(
        invoke(ctrl, handler, {
          organizationScope: { tenantWide: true },
          user: { sub: 'actor-1', tenant_id: '' },
        }),
      ).rejects.toMatchObject({ status: 403 });
    },
  );
});
