import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ParentChildGuard } from '../../common/guards/parent-child.guard';
import type { CompiledRoute } from '../../common/testing/app-module-routes.spec-helper';
import { RolesGuard } from '../roles.guard';
import {
  declaredGuardianRoutes,
  GUARDIAN_ROUTES,
} from './guardian-routes.census.spec-helper';

const guardsOf = (route: CompiledRoute): unknown[] =>
  [route.controller, route.handler].flatMap(
    (target) =>
      (Reflect.getMetadata(GUARDS_METADATA, target) as unknown[]) ?? [],
  );

describe('FR-018.a the guardian admission census', () => {
  let declared: CompiledRoute[];
  beforeAll(() => {
    declared = declaredGuardianRoutes();
  }, 180_000);

  it('the declared routes are exactly the listed ones', () => {
    expect(declared.map((route) => route.binding).sort()).toEqual([
      ...GUARDIAN_ROUTES,
    ]);
  });

  it('each runs the role gate and then the parent and child link check', () => {
    for (const route of declared) {
      const guards = guardsOf(route);
      expect([route.binding, guards.includes(RolesGuard)]).toEqual([
        route.binding,
        true,
      ]);
      expect([route.binding, guards.includes(ParentChildGuard)]).toEqual([
        route.binding,
        true,
      ]);
    }
  });
});
