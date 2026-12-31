import {
  compiledRoutesOf,
  loadAppModule,
  type CompiledRoute,
} from '../../common/testing/app-module-routes.spec-helper';
import { GUARDIAN_ROUTE } from './guardian-route';

/**
 * Feature 21 FR-018.a: every route that declares the guardian admission. Each
 * names one learner and runs the parent and child link check after the gate.
 */
export const GUARDIAN_ROUTES: readonly string[] = [
  'GET /api/v1/attendance/student/:studentId/records',
  'GET /api/v1/timetables/student/:studentId',
];

/** Every compiled route whose handler declares the admission. */
export function declaredGuardianRoutes(): CompiledRoute[] {
  return compiledRoutesOf(loadAppModule({ fullSurface: true })).filter(
    (route) => Reflect.getMetadata(GUARDIAN_ROUTE, route.handler) === true,
  );
}
