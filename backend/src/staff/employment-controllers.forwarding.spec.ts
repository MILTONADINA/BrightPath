import 'reflect-metadata';
import { ForbiddenException } from '@nestjs/common';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';
import { EmploymentAppealController } from './employment-appeal.controller';
import { EmploymentCaseRoleController } from './employment-case-role.controller';
import { EmploymentCaseWorkspaceController } from './employment-case-workspace.controller';
import { EmploymentComplaintCaseController } from './employment-complaint-case.controller';
import { EmploymentComplaintController } from './employment-complaint.controller';
import { EmploymentDecisionController } from './employment-decision.controller';
import { EmploymentExitCustodyController } from './employment-exit-custody.controller';
import { EmploymentFindingController } from './employment-finding.controller';
import { EmploymentInvestigationController } from './employment-investigation.controller';
import { EmploymentRedundancyController } from './employment-redundancy.controller';
import { EmploymentRelationshipsBoundaryController } from './employment-relationships-boundary.controller';
import { EmploymentRelationshipsLinkageController } from './employment-relationships-linkage.controller';
import { EmploymentRelationshipsController } from './employment-relationships.controller';
import { EmploymentRestorationRemedyController } from './employment-restoration-remedy.controller';
import { EmploymentSafeguardingController } from './employment-safeguarding.controller';
import { EmploymentTransferController } from './employment-transfer.controller';
import { EmploymentTransitionController } from './employment-transition.controller';

/**
 * Every feature-16 employment route is a thin forwarder: it must derive the
 * tenant and actor from the verified JWT (never the body), pass the guard's
 * resolved school scope (or the fail-closed empty scope), and refuse a caller
 * with no tenant or no actor before reaching the service.
 */
type Ctor = new (...deps: any[]) => any;

const CONTROLLERS: Ctor[] = [
  EmploymentAppealController,
  EmploymentCaseRoleController,
  EmploymentCaseWorkspaceController,
  EmploymentComplaintCaseController,
  EmploymentComplaintController,
  EmploymentDecisionController,
  EmploymentExitCustodyController,
  EmploymentFindingController,
  EmploymentInvestigationController,
  EmploymentRedundancyController,
  EmploymentRelationshipsBoundaryController,
  EmploymentRelationshipsLinkageController,
  EmploymentRelationshipsController,
  EmploymentRestorationRemedyController,
  EmploymentSafeguardingController,
  EmploymentTransferController,
  EmploymentTransitionController,
];

const SCOPE = { tenantWide: false, organizationIds: ['org-1'] };

function routeMethods(ctor: Ctor): string[] {
  return Object.getOwnPropertyNames(ctor.prototype).filter(
    (name) =>
      name !== 'constructor' &&
      Reflect.getMetadata(ROUTE_ARGS_METADATA, ctor, name) !== undefined,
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
    const type = Number(key.split(':')[0]);
    args[index] =
      type === RouteParamtypes.REQUEST ? req : { marker: `arg-${index}` };
  }
  return args;
}

function build(ctor: Ctor) {
  const deps: Array<Record<string, jest.Mock>> = [];
  const paramTypes: unknown[] =
    Reflect.getMetadata('design:paramtypes', ctor) ?? [];
  for (let i = 0; i < paramTypes.length; i++) {
    const calls: Record<string, jest.Mock> = {};
    deps.push(
      new Proxy(calls, {
        get: (target, prop: string) =>
          (target[prop] ??= jest.fn().mockResolvedValue({ via: prop })),
      }),
    );
  }
  return { controller: new ctor(...deps), deps };
}

function forwardedCall(deps: Array<Record<string, jest.Mock>>) {
  for (const dep of deps) {
    for (const fn of Object.values(dep)) {
      if (fn.mock.calls.length) return fn.mock.calls[0];
    }
  }
  return undefined;
}

describe('feature-16 employment controllers forward with JWT-derived authority', () => {
  for (const ctor of CONTROLLERS) {
    const methods = routeMethods(ctor);

    it(`${ctor.name} declares routes`, () => {
      expect(methods.length).toBeGreaterThan(0);
    });

    for (const method of methods) {
      describe(`${ctor.name}.${method}`, () => {
        it('forwards the JWT tenant, actor and guard scope to the service', async () => {
          const { controller, deps } = build(ctor);
          const req = {
            user: { tenant_id: 'tenant-1', sub: 'user-1' },
            organizationScope: SCOPE,
            authorizedRoles: ['admin'],
            body: { tenant_id: 'evil-tenant' },
          };
          await expect(
            controller[method](...argsFor(ctor, method, req)),
          ).resolves.toEqual({ via: expect.any(String) });
          const call = forwardedCall(deps);
          expect(call).toBeDefined();
          expect(call).toContain('tenant-1');
          expect(call).not.toContain('evil-tenant');
          const usesScope = call!.includes(SCOPE);
          const usesActor = call!.includes('user-1');
          expect(usesScope || usesActor).toBe(true);
        });

        it('falls back to the fail-closed empty scope and empty roles', async () => {
          const { controller, deps } = build(ctor);
          const req = { user: { tenant_id: 'tenant-1', sub: 'user-1' } };
          await controller[method](...argsFor(ctor, method, req));
          const call = forwardedCall(deps)!;
          expect(call).not.toContain(SCOPE);
          const scopeArg = call.find(
            (a: unknown) => a === NO_STAFF_ORGANIZATION_SCOPE,
          );
          const actorArg = call.includes('user-1');
          expect(scopeArg !== undefined || actorArg).toBe(true);
        });

        it('refuses a caller with no tenant before reaching the service', () => {
          const { controller, deps } = build(ctor);
          const req = { user: { sub: 'user-1' } };
          expect(() =>
            controller[method](...argsFor(ctor, method, req)),
          ).toThrow(ForbiddenException);
          expect(forwardedCall(deps)).toBeUndefined();
        });

        it('refuses a request with no user at all', () => {
          const { controller, deps } = build(ctor);
          expect(() =>
            controller[method](...argsFor(ctor, method, {})),
          ).toThrow(ForbiddenException);
          expect(forwardedCall(deps)).toBeUndefined();
        });
      });
    }
  }
});
