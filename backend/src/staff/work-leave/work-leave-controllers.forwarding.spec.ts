jest.mock('./work-leave-leave-policy.helper');
jest.mock('./work-leave-leave-request.helper');
jest.mock('./work-leave-leave-emergency.helper');
jest.mock('./work-leave-time.helper');
jest.mock('./work-leave-timesheet.helper');
jest.mock('./work-leave-assessment.helper');
jest.mock('./work-leave-payroll-input.helper');
jest.mock('./work-leave-capture.helper');
jest.mock('./work-leave-terms.helper');
jest.mock('./work-leave-assessment-response.helper');
jest.mock('./work-leave-schedule.helper');

import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import * as policy from './work-leave-leave-policy.helper';
import * as request from './work-leave-leave-request.helper';
import * as emergency from './work-leave-leave-emergency.helper';
import * as time from './work-leave-time.helper';
import * as timesheet from './work-leave-timesheet.helper';
import * as assessment from './work-leave-assessment.helper';
import * as payrollInput from './work-leave-payroll-input.helper';
import * as capture from './work-leave-capture.helper';
import * as terms from './work-leave-terms.helper';
import * as response from './work-leave-assessment-response.helper';
import * as schedule from './work-leave-schedule.helper';
import { WorkLeaveDepsProvider } from './work-leave-deps.provider';
import { WorkLeaveAssessmentController } from './work-leave-assessment.controller';
import { WorkLeaveLeaveAdminController } from './work-leave-leave-admin.controller';
import { WorkLeaveLeaveRequestsController } from './work-leave-leave-requests.controller';
import { WorkLeaveTermsController } from './work-leave-terms.controller';
import { WorkLeaveTimeController } from './work-leave-time.controller';
import { WorkLeaveTimesheetController } from './work-leave-timesheet.controller';

/**
 * Work-and-leave routes carry no role authority (@SkipRoles); each must pass
 * the JWT-derived tenant and actor plus the injected collaborators to its
 * capability-checking helper, and fail closed without a tenant or actor.
 */
type Ctor = new (...deps: any[]) => any;
const CONTROLLERS: Ctor[] = [
  WorkLeaveAssessmentController,
  WorkLeaveLeaveAdminController,
  WorkLeaveLeaveRequestsController,
  WorkLeaveTermsController,
  WorkLeaveTimeController,
  WorkLeaveTimesheetController,
];
const MODULES = [
  policy,
  request,
  emergency,
  time,
  timesheet,
  assessment,
  payrollInput,
  capture,
  terms,
  response,
  schedule,
];
const helperMocks = (): jest.Mock[] =>
  MODULES.flatMap((m) =>
    Object.values(m).filter((v): v is jest.Mock => jest.isMockFunction(v)),
  );

const collaborators = {
  prisma: { p: 1 },
  audit: { a: 1 },
  grants: { g: 1 },
  ports: { q: 1 },
};
const provider = () =>
  new WorkLeaveDepsProvider(
    collaborators.prisma as any,
    collaborators.audit as any,
    collaborators.grants as any,
    collaborators.ports as any,
  );

function routeMethods(ctor: Ctor): string[] {
  return Object.getOwnPropertyNames(ctor.prototype).filter(
    (n) =>
      n !== 'constructor' &&
      Reflect.getMetadata(ROUTE_ARGS_METADATA, ctor, n) !== undefined,
  );
}
function argsFor(ctor: Ctor, method: string, req: unknown): unknown[] {
  const meta: Record<string, { index: number }> = Reflect.getMetadata(
    ROUTE_ARGS_METADATA,
    ctor,
    method,
  );
  const args: unknown[] = [];
  for (const [key, { index }] of Object.entries(meta)) {
    args[index] =
      Number(key.split(':')[0]) === RouteParamtypes.REQUEST
        ? req
        : { marker: `arg-${index}` };
  }
  return args;
}
function calledHelpers() {
  return helperMocks().filter((m) => m.mock.calls.length > 0);
}

describe('work-and-leave controllers forward the authenticated actor', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    for (const m of helperMocks()) m.mockResolvedValue({ ok: true });
  });

  for (const ctor of CONTROLLERS) {
    const methods = routeMethods(ctor);
    it(`${ctor.name} declares routes`, () =>
      expect(methods.length).toBeGreaterThan(0));

    for (const method of methods) {
      it(`${ctor.name}.${method} passes deps and JWT actor to exactly one helper`, async () => {
        const controller = new ctor(provider());
        const req = {
          user: { tenant_id: 'tenant-1', sub: 'user-1' },
          body: { tenant_id: 'evil' },
        };
        const args = argsFor(ctor, method, req);
        await expect(controller[method](...args)).resolves.toEqual({
          ok: true,
        });
        const called = calledHelpers();
        expect(called).toHaveLength(1);
        const call = called[0].mock.calls[0];
        expect(call[0]).toEqual(collaborators);
        expect(call[1]).toEqual({
          tenantId: 'tenant-1',
          actorUserId: 'user-1',
          // No snapshot on this bare request: no acting school, no grant.
          actingSchoolId: null,
        });
        for (const a of args.filter((x) => x !== req))
          expect(call).toContain(a);
      });

      it(`${ctor.name}.${method} refuses a caller without a tenant`, () => {
        const controller = new ctor(provider());
        expect(() =>
          controller[method](...argsFor(ctor, method, { user: { sub: 'u' } })),
        ).toThrow(ForbiddenException);
        expect(calledHelpers()).toHaveLength(0);
      });

      it(`${ctor.name}.${method} refuses a caller without an actor`, () => {
        const controller = new ctor(provider());
        expect(() =>
          controller[method](
            ...argsFor(ctor, method, { user: { tenant_id: 't' } }),
          ),
        ).toThrow();
        expect(calledHelpers()).toHaveLength(0);
      });
    }
  }
});
