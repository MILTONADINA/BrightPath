import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import {
  LMS_ASSIGNMENT_MODEL_CAPABILITY_KEY,
  LmsAssignmentModelCapabilityGuard,
} from '../../lms/lms-assignment-model-capability.guard';
import {
  namedSchool,
  pathSchool,
  STAFF_ROUTE_SCHOOLS,
  type PathSchool,
} from './staff-route-schools';
import {
  TVET_PRODUCER_NOMINATION,
  TvetProducerNamedGuard,
} from '../../tvet/competency/tvet-producer-named.guard';
import { schoolNotFound } from '../authorization-snapshot.helper';
import { RolesGuard } from '../roles.guard';
import {
  membershipLookupProblems,
  STAFF_GRANT_ROUTES,
} from './staff-grant-routes.census';
import {
  declaredStaffGrantRoutes,
  type DeclaredRoute,
} from './staff-grant-routes.census.spec-helper';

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
      const { pathParam } = route.school as Partial<PathSchool>;
      expect([
        route.binding,
        pathParam
          ? route.binding.includes(`/:${pathParam}`)
          : STAFF_ROUTE_SCHOOLS.includes(route.school),
      ]).toEqual([route.binding, true]);
    }
  });

  it('each declared route answers the refusal its entry names', () => {
    for (const route of declared) {
      expect([route.binding, route.refuse]).toEqual([
        route.binding,
        STAFF_GRANT_ROUTES[route.binding].refuse,
      ]);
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

  it('a membership route proves membership of the school its path names', () => {
    expect(membershipLookupProblems(declared, STAFF_GRANT_ROUTES)).toEqual([]);
    // Planted: an entry of the membership kind with any other lookup is red.
    const binding = 'GET /api/v1/x/schools/:schoolId/things';
    const table = {
      [binding]: { checkedBy: 'membership' as const, refuse: schoolNotFound },
    };
    const broken = [namedSchool, pathSchool('campusId')];
    for (const school of broken)
      expect(membershipLookupProblems([{ binding, school }], table)).toEqual([
        binding,
      ]);
    expect(
      membershipLookupProblems(
        [{ binding, school: pathSchool('schoolId') }],
        table,
      ),
    ).toEqual([]);
  });

  it('a nomination route runs the nomination guard and names that family', () => {
    for (const route of declared) {
      const listed = STAFF_GRANT_ROUTES[route.binding];
      if (listed.checkedBy !== 'nomination') continue;
      expect(guardsOf(route)).toContain(TvetProducerNamedGuard);
      expect(
        Reflect.getMetadata(TVET_PRODUCER_NOMINATION, route.handler),
      ).toMatchObject({ family: listed.family });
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
