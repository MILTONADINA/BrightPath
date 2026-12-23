import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import {
  LMS_ASSIGNMENT_MODEL_CAPABILITY_KEY,
  LmsAssignmentModelCapabilityGuard,
} from '../../lms/lms-assignment-model-capability.guard';
import { LMS_STAFF_ROUTE_SCHOOLS } from '../../lms/lms-staff-route-schools';
import { RolesGuard } from '../roles.guard';
import {
  declaredStaffGrantRoutes,
  STAFF_GRANT_ROUTES,
  type DeclaredRoute,
} from './staff-grant-routes.census';

const guardsOf = (route: DeclaredRoute): unknown[] =>
  [route.controller, route.handler].flatMap(
    (target) =>
      (Reflect.getMetadata(GUARDS_METADATA, target) as unknown[]) ?? [],
  );

describe('FR-073 the staff grant admission census', () => {
  let declared: DeclaredRoute[];
  beforeAll(() => {
    declared = declaredStaffGrantRoutes();
  }, 180_000);

  it('the declared routes are exactly the listed ones', () => {
    expect(declared.map((route) => route.binding).sort()).toEqual(
      Object.keys(STAFF_GRANT_ROUTES).sort(),
    );
  });

  it('each declared route runs the role gate and resolves its school by a listed lookup', () => {
    for (const route of declared) {
      expect([route.binding, guardsOf(route).includes(RolesGuard)]).toEqual([
        route.binding,
        true,
      ]);
      expect([
        route.binding,
        LMS_STAFF_ROUTE_SCHOOLS.includes(route.school),
      ]).toEqual([route.binding, true]);
    }
  });

  it('a guard-checked route carries its capability guard and that capability', () => {
    for (const route of declared) {
      const listed = STAFF_GRANT_ROUTES[route.binding];
      if (listed.checkedBy !== 'guard') continue;
      expect(guardsOf(route)).toContain(LmsAssignmentModelCapabilityGuard);
      expect(
        Reflect.getMetadata(LMS_ASSIGNMENT_MODEL_CAPABILITY_KEY, route.handler),
      ).toBe(listed.capability);
    }
  });

  it('only the quiz list rests on a relationship in place of a capability', () => {
    expect(
      Object.entries(STAFF_GRANT_ROUTES)
        .filter(([, listed]) => listed.checkedBy === 'relationship')
        .map(([binding]) => binding),
    ).toEqual(['GET /api/v1/lms/quizzes']);
  });
});
