import 'reflect-metadata';
import {
  ExecutionContext,
  NotFoundException,
  RequestMethod,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PATH_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { LeaveController } from './leave/leave.controller';
import { StaffController } from './staff.controller';
import {
  ADMITTED_HR_PROTOTYPE_OPERATION_IDS,
  HR_PROTOTYPE_OPERATION_KEY,
  HR_PROTOTYPE_OPERATIONS,
  HrPrototypeOperation,
} from './hr-prototype-containment.catalogue';
import {
  HrPrototypeContained,
  HrPrototypeContainmentGuard,
} from './hr-prototype-containment.guard';

const METHOD_NAMES: Record<number, HrPrototypeOperation['method']> = {
  [RequestMethod.GET]: 'GET',
  [RequestMethod.POST]: 'POST',
  [RequestMethod.PATCH]: 'PATCH',
  [RequestMethod.DELETE]: 'DELETE',
};

function joinRoute(...parts: string[]): string {
  return parts
    .map((p) => p.replace(/^\/+|\/+$/g, ''))
    .filter((p) => p.length > 0)
    .join('/');
}

/** Reads the real Nest route table of a controller class. */
function routesOf(
  controller: new (...args: never[]) => unknown,
): Array<{ id: string | undefined; method: string; route: string }> {
  const prefix: string = Reflect.getMetadata(PATH_METADATA, controller) ?? '';
  const proto = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(proto)
    .filter((name) => name !== 'constructor')
    .map((name) => proto[name] as object)
    .filter((handler) => Reflect.hasMetadata(METHOD_METADATA, handler))
    .map((handler) => ({
      id: Reflect.getMetadata(HR_PROTOTYPE_OPERATION_KEY, handler) as
        string | undefined,
      method:
        METHOD_NAMES[Reflect.getMetadata(METHOD_METADATA, handler) as number],
      route: joinRoute(
        prefix,
        Reflect.getMetadata(PATH_METADATA, handler) as string,
      ),
    }));
}

function contextFor(handler: object): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => class {},
  } as unknown as ExecutionContext;
}

describe('FR-001 (BP-BLUEPRINT-0246-001 / BP-BLUEPRINT-0246-AC-001): prototype HR route containment', () => {
  const guard = new HrPrototypeContainmentGuard(new Reflector());

  it('FR-001 enumerates every prototype HR handler of the real controllers and nothing else', () => {
    const live = [
      ...routesOf(LeaveController),
      ...routesOf(StaffController),
    ].filter((r) => r.id !== undefined);
    const catalogued = HR_PROTOTYPE_OPERATIONS.map((op) => ({ ...op }));

    expect(live.map((r) => r.id).sort()).toEqual(
      catalogued.map((op) => op.id).sort(),
    );
    for (const op of catalogued) {
      expect(live).toContainEqual({
        id: op.id,
        method: op.method,
        route: op.route,
      });
    }
    expect(new Set(catalogued.map((op) => op.id)).size).toBe(catalogued.length);
  });

  it('FR-001 leaves no LeaveController handler outside the catalogue', () => {
    const leaveRoutes = routesOf(LeaveController);
    expect(leaveRoutes.length).toBeGreaterThan(0);
    expect(leaveRoutes.filter((r) => r.id === undefined)).toEqual([]);
  });

  it('FR-001 admits no prototype HR operation by default', () => {
    expect(ADMITTED_HR_PROTOTYPE_OPERATION_IDS.size).toBe(0);
  });

  it('FR-001 denies a catalogued unadmitted operation with 404 before the handler runs', () => {
    const handler = (): string => 'reached';
    Reflect.defineMetadata(
      HR_PROTOTYPE_OPERATION_KEY,
      'staff.record.remove',
      handler,
    );
    expect(() => guard.canActivate(contextFor(handler))).toThrow(
      NotFoundException,
    );
  });

  it('FR-001 lets handlers outside the catalogue pass through the containment guard', () => {
    const handler = (): string => 'ok';
    expect(guard.canActivate(contextFor(handler))).toBe(true);
  });

  it('FR-001 excludes every contained handler from OpenAPI (not advertised)', () => {
    class Probe {
      @HrPrototypeContained('staff.leave.request.create')
      run(): void {
        return undefined;
      }
    }
    expect(
      Reflect.getMetadata('swagger/apiExcludeEndpoint', Probe.prototype.run),
    ).toEqual({ disable: true });
  });
});
