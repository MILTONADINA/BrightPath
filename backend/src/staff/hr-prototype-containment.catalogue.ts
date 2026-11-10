/**
 * feature-16 FR-001 (BP-BLUEPRINT-0246-001, AC BP-BLUEPRINT-0246-AC-001):
 * the closed enumeration of prototype HR and payroll HTTP operations.
 *
 * Every operation listed here is denied (404, not advertised in OpenAPI) unless
 * its id is in ADMITTED_HR_PROTOTYPE_OPERATION_IDS. The admitted set is empty:
 * no employment-decision or prototype HR workflow is enabled in
 * FIRST_SCHOOL_PORTAL_V1 (feature-16 Assumptions). Admitting an operation is an
 * owner decision that also needs its own legitimate-success and adverse
 * evidence (FR-001 closing sentence), not a code change in a controller.
 *
 * Route cross-check: staff/hr-prototype-containment.spec.ts reads the Nest route
 * metadata of every decorated handler and fails if this list and the handlers
 * drift apart in either direction.
 *
 * No Nest imports here so the catalogue can be read by guards, specs and tools
 * without importing controllers.
 */

export const HR_PROTOTYPE_OPERATION_KEY = 'hrPrototypeOperationId';

export type HrPrototypeHttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export interface HrPrototypeOperation {
  readonly id: string;
  readonly method: HrPrototypeHttpMethod;
  /** Full route template, no leading slash, as Nest sees it (controller prefix + handler path). */
  readonly route: string;
  /** OpenAPI summary kept on the exclusion for when an owner admits the operation. */
  readonly summary: string;
}

export const HR_PROTOTYPE_OPERATIONS: readonly HrPrototypeOperation[] = [
  {
    id: 'staff.leave.request.create',
    method: 'POST',
    route: 'staff/leave/requests',
    summary: 'Create a leave request',
  },
  {
    id: 'staff.leave.request.list',
    method: 'GET',
    route: 'staff/leave/requests',
    summary: 'List all leave requests',
  },
  {
    id: 'staff.leave.request.listByStaff',
    method: 'GET',
    route: 'staff/leave/requests/staff/:staffId',
    summary: 'Get leave requests for a staff member',
  },
  {
    id: 'staff.leave.request.approve',
    method: 'POST',
    route: 'staff/leave/requests/:id/approve',
    summary: 'Approve a leave request',
  },
  {
    id: 'staff.leave.request.reject',
    method: 'POST',
    route: 'staff/leave/requests/:id/reject',
    summary: 'Reject a leave request',
  },
  {
    id: 'staff.leave.request.deny',
    method: 'POST',
    route: 'staff/leave/requests/:id/deny',
    summary: 'Deny a leave request (reason optional)',
  },
  {
    id: 'staff.leave.request.cancel',
    method: 'POST',
    route: 'staff/leave/requests/:id/cancel',
    summary: 'Cancel a leave request',
  },
  {
    id: 'staff.leave.balance.read',
    method: 'GET',
    route: 'staff/leave/balance/:staffId',
    summary: 'Get leave balance for a staff member',
  },
  {
    id: 'staff.record.remove',
    method: 'DELETE',
    route: 'staff/:id',
    summary: 'Delete a staff member',
  },
];

/** Empty by default: no prototype HR/payroll operation is admitted. */
export const ADMITTED_HR_PROTOTYPE_OPERATION_IDS: ReadonlySet<string> =
  new Set<string>();

export function isHrPrototypeOperationAdmitted(id: string): boolean {
  return ADMITTED_HR_PROTOTYPE_OPERATION_IDS.has(id);
}

/** Resolves a catalogued operation; an uncatalogued id is a programming error. */
export function hrPrototypeOperationById(id: string): HrPrototypeOperation {
  const op = HR_PROTOTYPE_OPERATIONS.find((candidate) => candidate.id === id);
  if (!op) throw new Error(`Uncatalogued HR prototype operation: ${id}`);
  return op;
}
