import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { ExecutionContext } from '@nestjs/common';
import { ActivitiesEventScheduleController } from './activities-event-schedule.controller';
import { ActivitiesListsController } from './activities-lists.controller';
import { ActivitiesResultsController } from './activities-results.controller';
import { ActivitiesPublicationsController } from './activities-publications.controller';
import { ActivitiesRecordsController } from './activities-records.controller';
import { ActivityOperationGuard } from './activities-operation.guard';
import {
  ACTIVITY_OPERATION_IDS,
  ACTIVITY_OPERATION_KEY,
  ActivityOperationId,
  ENABLED_ACTIVITY_OPERATIONS,
} from './activities-operations';

const CONTROLLERS = [
  ActivitiesEventScheduleController,
  ActivitiesListsController,
  ActivitiesResultsController,
  ActivitiesPublicationsController,
  ActivitiesRecordsController,
];

interface Route {
  cls: new (...a: never[]) => object;
  name: string;
  op: ActivityOperationId;
}

function inventory(): Route[] {
  const routes: Route[] = [];
  for (const cls of CONTROLLERS) {
    for (const name of Object.getOwnPropertyNames(cls.prototype)) {
      if (name === 'constructor') continue;
      const handler = (cls.prototype as Record<string, unknown>)[name];
      if (typeof handler !== 'function') continue;
      const op = Reflect.getMetadata(ACTIVITY_OPERATION_KEY, handler) as
        ActivityOperationId | undefined;
      if (Reflect.getMetadata('path', handler) === undefined) continue;
      routes.push({ cls, name, op: op as ActivityOperationId });
    }
  }
  return routes;
}

describe('BP-RELEASE-AC-001 FR-007 activity operations have no reachable success path', () => {
  it('BP-RELEASE-AC-001 FR-007: every activity route is gated by ActivityOperationGuard and the server denies each one with RELEASE.OPERATION.DISABLED while the profile enables none', () => {
    expect(ENABLED_ACTIVITY_OPERATIONS.size).toBe(0);
    const routes = inventory();
    expect(routes.length).toBeGreaterThanOrEqual(ACTIVITY_OPERATION_IDS.length);
    const reflector = new Reflector();
    const guard = new ActivityOperationGuard(
      reflector,
      ENABLED_ACTIVITY_OPERATIONS,
    );
    const seen = new Set<string>();
    for (const route of routes) {
      const guards = Reflect.getMetadata('__guards__', route.cls) as unknown[];
      expect(guards).toContain(ActivityOperationGuard);
      expect(route.op).toBeDefined();
      seen.add(route.op);
      const ctx = {
        getHandler: () =>
          (route.cls.prototype as Record<string, () => void>)[route.name],
        getClass: () => route.cls,
      } as unknown as ExecutionContext;
      expect(() => guard.canActivate(ctx)).toThrow(
        expect.objectContaining({
          message: 'This operation is not enabled for this release.',
        }),
      );
    }
    for (const id of ACTIVITY_OPERATION_IDS) expect(seen.has(id)).toBe(true);
  });
});
