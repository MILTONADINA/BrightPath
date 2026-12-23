import {
  compiledRoutesOf,
  loadAppModule,
  type CompiledRoute,
} from '../../common/testing/app-module-routes.spec-helper';
import { STAFF_GRANT_ROUTE, type RouteSchool } from './staff-grant-route';

/**
 * Feature 30 FR-073: every route that declares the staff grant admission, with
 * the capability that decides it. `guard`: the capability guard reads it from the
 * handler. `service`: the service checks it after loading the record; the route
 * suite shows the refusal without it.
 */
export const STAFF_GRANT_ROUTES: Readonly<
  Record<string, { capability: string; checkedBy: 'guard' | 'service' }>
> = {
  'GET /api/v1/lms/assignments/:id/lateness': {
    capability: 'lms.assignment.lateness.read',
    checkedBy: 'guard',
  },
  'POST /api/v1/lms/assignments/:id/lateness/:factId/consequence': {
    capability: 'lms.assignment.lateness.decide',
    checkedBy: 'guard',
  },
  'POST /api/v1/lms/assignments/:id/publish': {
    capability: 'lms.assignment.publish',
    checkedBy: 'guard',
  },
  'POST /api/v1/lms/assignments/:id/extensions': {
    capability: 'lms.assignment.extend',
    checkedBy: 'guard',
  },
  'GET /api/v1/lms/quizzes/:id/attempts': {
    capability: 'lms.quiz.attempts_read',
    checkedBy: 'service',
  },
  'POST /api/v1/lms/quizzes/:id/publish': {
    capability: 'lms.quiz.publish',
    checkedBy: 'service',
  },
  'POST /api/v1/lms/attempts/:id/extensions': {
    capability: 'lms.attempt.extend',
    checkedBy: 'service',
  },
  'POST /api/v1/lms/attempts/:id/reconcile': {
    capability: 'lms.attempt.reconcile',
    checkedBy: 'service',
  },
  'POST /api/v1/lms/quizzes': {
    capability: 'lms.quiz.author',
    checkedBy: 'service',
  },
  'PATCH /api/v1/lms/quizzes/:id': {
    capability: 'lms.quiz.author',
    checkedBy: 'service',
  },
  'PUT /api/v1/lms/quizzes/:id/policies': {
    capability: 'lms.quiz.author',
    checkedBy: 'service',
  },
  'POST /api/v1/lms/quizzes/:id/questions': {
    capability: 'lms.quiz.author',
    checkedBy: 'service',
  },
  'PUT /api/v1/lms/quizzes/:id/questions/order': {
    capability: 'lms.quiz.author',
    checkedBy: 'service',
  },
};

export interface DeclaredRoute extends CompiledRoute {
  school: RouteSchool;
}

/** Every compiled route whose handler declares the admission. */
export function declaredStaffGrantRoutes(): DeclaredRoute[] {
  return compiledRoutesOf(loadAppModule({ fullSurface: true })).flatMap(
    (route) => {
      const school = Reflect.getMetadata(STAFF_GRANT_ROUTE, route.handler) as
        RouteSchool | undefined;
      return school ? [{ ...route, school }] : [];
    },
  );
}
