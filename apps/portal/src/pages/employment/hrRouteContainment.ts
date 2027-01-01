/**
 * feature-16 FR-001 (BP-BLUEPRINT-0246-001) — portal side of prototype HR
 * containment.
 *
 * Each portal /hr/* route is mapped to the backend operation ids it depends on,
 * as listed in backend/src/staff/hr-prototype-containment.catalogue.ts. A route
 * is admitted only when every operation it needs is admitted. The backend
 * admitted set is empty (FIRST_SCHOOL_PORTAL_V1), so this mirror is empty too:
 * the leave screens are routed to a neutral "not available" page and are
 * neither linked nor advertised. Admitting one is an owner decision recorded in
 * the backend catalogue first; this list then follows it.
 *
 * /hr/staff-directory (GET /staff) and /hr/staff-assignments
 * (GET /staff/:id/assignments) call no catalogued prototype operation and stay,
 * as does /hr/employment-records (GET /hr/employment-choices, feature 17).
 */
export interface ContainedHrRoute {
  path: string;
  operations: readonly string[];
}

export const CONTAINED_HR_ROUTES: readonly ContainedHrRoute[] = [
  {
    path: '/hr/leave-requests',
    operations: ['staff.leave.request.list', 'staff.leave.request.decide', 'staff.leave.request.cancel'],
  },
  {
    path: '/hr/leave-balance',
    operations: ['staff.leave.balance.read'],
  },
  { path: '/hr/leave', operations: ['staff.leave.request.list'] },
  {
    path: '/hr/leave-management',
    operations: ['staff.leave.request.list', 'staff.leave.request.decide', 'staff.leave.request.cancel'],
  },
];

/** Mirror of ADMITTED_HR_PROTOTYPE_OPERATION_IDS (backend). Empty: nothing is admitted. */
export const ADMITTED_HR_PROTOTYPE_OPERATION_IDS: ReadonlySet<string> = new Set<string>();

export function isHrRouteAdmitted(route: ContainedHrRoute): boolean {
  return route.operations.every((id) => ADMITTED_HR_PROTOTYPE_OPERATION_IDS.has(id));
}

/** HR routes that keep their real screen because they need no catalogued prototype operation. */
export const UNCONTAINED_HR_ROUTES: readonly string[] = [
  '/hr/staff-directory',
  '/hr/staff-assignments',
  '/hr/employment-records',
];
