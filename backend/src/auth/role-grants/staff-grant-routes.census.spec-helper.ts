/**
 * Reads the compiled routes for the staff grant census. Apart from the table
 * because it loads the application: a build source may not import a spec helper.
 */
import {
  compiledRoutesOf,
  loadAppModule,
  type CompiledRoute,
} from '../../common/testing/app-module-routes.spec-helper';
import {
  STAFF_GRANT_ROUTE,
  type StaffGrantDeclaration,
} from './staff-grant-route';

export interface DeclaredRoute extends CompiledRoute, StaffGrantDeclaration {}

/** Every compiled route whose handler declares the admission. */
export function declaredStaffGrantRoutes(): DeclaredRoute[] {
  return compiledRoutesOf(loadAppModule({ fullSurface: true })).flatMap(
    (route) => {
      const declared = Reflect.getMetadata(STAFF_GRANT_ROUTE, route.handler) as
        StaffGrantDeclaration | undefined;
      return declared ? [{ ...route, ...declared }] : [];
    },
  );
}
