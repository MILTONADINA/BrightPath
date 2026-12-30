import type { Type } from '@nestjs/common';
import 'reflect-metadata';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { TeacherActivityController } from './teacher-activity.controller';
import { TeacherAnalyticsController } from './teacher-analytics.controller';
import { TeacherParentsController } from './teacher-parents.controller';
import { TeacherAssessmentReadsController } from './teacher-assessment-reads.controller';
import { TeacherAssessmentsController } from './teacher-assessments.controller';
import { TeacherClassCountsController } from './teacher-class-counts.controller';
import { TeacherClassesController } from './teacher-classes.controller';
import { TeacherDiscoveryController } from './teacher-discovery.controller';
import { TeacherGradesController } from './teacher-grades.controller';
import { TeacherHomeworkController } from './teacher-homework.controller';
import { TeacherStatsController } from './teacher-stats.controller';
import { TeacherController } from './teacher.controller';

type Handler = (...args: unknown[]) => unknown;

/** [controller, handlers that require a tenant, handlers that require an actor]. */
const CASES: ReadonlyArray<
  readonly [Type<object>, readonly string[], readonly string[]]
> = [
  [TeacherActivityController, ['getActivityFeed'], []],
  [
    TeacherAnalyticsController,
    [
      'getAnalyticsClasses',
      'getAnalyticsPerformance',
      'getAssignmentStats',
      'getParentsByIds',
      'getTeacherStudents',
      'getLMSStats',
    ],
    [
      'getAnalyticsClasses',
      'getAnalyticsPerformance',
      'getAssignmentStats',
      'getParentsByIds',
      'getTeacherStudents',
      'getLMSStats',
      'getTeacherMaterials',
    ],
  ],
  // AE-03: `GET /teacher/parents` moved here from TeacherAnalyticsController
  // (at its line cap); the same tenant and actor refusals apply to it.
  [TeacherParentsController, ['getAllParents'], ['getAllParents']],
  [
    TeacherAssessmentReadsController,
    ['getAssessments', 'getAssessmentDetail', 'getTermAssessments'],
    [],
  ],
  [
    TeacherAssessmentsController,
    [
      'createAssessment',
      'deleteAssessment',
      'getAssessmentRoster',
      'saveGrades',
    ],
    [],
  ],
  [TeacherClassCountsController, ['getStudentCountForClasses'], []],
  [
    TeacherClassesController,
    [
      'getTeacherClasses',
      'getMyClasses',
      'getClassEnrollments',
      'getClassRoster',
      'getClassStudentCount',
      'getClassParents',
    ],
    [],
  ],
  [
    TeacherDiscoveryController,
    ['getSubjects', 'getCourses', 'getClassesAndSubjects'],
    [],
  ],
  [
    TeacherGradesController,
    ['getCATs', 'getGradeStatus', 'getClassGrades'],
    [],
  ],
  [
    TeacherHomeworkController,
    [
      'getTeacherAssignments',
      'getRecentAssignments',
      'getRecentSubmissions',
      'getHomework',
      'createHomework',
    ],
    [],
  ],
  [TeacherStatsController, ['getAssignmentStats'], []],
  [
    TeacherController,
    ['getStaffRecord', 'getTimetable', 'getTeacherStats', 'getCurrentTerm'],
    [],
  ],
];
/** A collaborator that fails the test if any method is invoked. */
const forbiddenCollaborator = (calls: string[]) =>
  new Proxy(
    {},
    {
      get: (_target, prop) => () => {
        calls.push(String(prop));
        throw new Error(`collaborator reached: ${String(prop)}`);
      },
    },
  );

const build = (ctor: Type<object>, calls: string[]) => {
  const deps: unknown[] = Reflect.getMetadata('design:paramtypes', ctor) ?? [];
  const Ctor = ctor;
  return new Ctor(...deps.map(() => forbiddenCollaborator(calls)));
};

/** Route handlers (via Nest route metadata) and the slot their @Req() fills. */
const routes = (ctor: Type<object>) => {
  const proto = ctor.prototype as Record<string, unknown>;
  const found = new Map<string, number>();
  for (const name of Object.getOwnPropertyNames(proto)) {
    const fn = proto[name];
    if (typeof fn !== 'function') continue;
    if (Reflect.getMetadata(METHOD_METADATA, fn) === undefined) continue;
    if (Reflect.getMetadata(PATH_METADATA, fn) === undefined) continue;
    const args = (Reflect.getMetadata(ROUTE_ARGS_METADATA, ctor, name) ??
      {}) as Record<string, unknown>;
    // RouteParamtypes.REQUEST === 0: keys look like "0:<index>".
    const slot = Object.keys(args).find((k) => k.startsWith('0:'));
    if (slot !== undefined) found.set(name, Number(slot.split(':')[1]));
  }
  return found;
};

const call = (
  instance: object,
  ctor: Type<object>,
  name: string,
  slots: Map<string, number>,
  req: unknown,
): Promise<unknown> => {
  const slot = slots.get(name) as number;
  const params = (Reflect.getMetadata(ROUTE_ARGS_METADATA, ctor, name) ??
    {}) as Record<string, unknown>;
  const width = Math.max(
    slot,
    ...Object.keys(params).map((k) => Number(k.split(':')[1])),
  );
  // Neutral stand-ins for body/query/param slots; the request goes ONLY in
  // the slot the @Req() decorator occupies.
  const args: unknown[] = Array.from({ length: width + 1 }, () => ({}));
  args[slot] = req;
  const fn = (instance as Record<string, Handler>)[name];
  return Promise.resolve().then(() => fn.apply(instance, args));
};

describe.each(CASES)(
  '%p request identity',
  (ctor, tenantHandlers, actorHandlers) => {
    const slots = routes(ctor);

    it('every converted handler is a routed handler with an @Req() slot', () => {
      for (const name of [...tenantHandlers, ...actorHandlers]) {
        expect(slots.has(name)).toBe(true);
      }
    });

    for (const name of tenantHandlers) {
      it(`${name} refuses a request without a tenant (403) and reaches no service`, async () => {
        const calls: string[] = [];
        await expect(
          call(build(ctor, calls), ctor, name, slots, {
            user: { sub: 'actor-1' },
          }),
        ).rejects.toThrow(ForbiddenException);
        expect(calls).toEqual([]);
      });
    }

    for (const name of actorHandlers) {
      it(`${name} refuses a request without an actor (401) and reaches no service`, async () => {
        const calls: string[] = [];
        await expect(
          call(build(ctor, calls), ctor, name, slots, {
            tenantId: 'tenant-1',
            user: { tenant_id: 'tenant-1' },
          }),
        ).rejects.toThrow(UnauthorizedException);
        expect(calls).toEqual([]);
      });
    }
  },
);
