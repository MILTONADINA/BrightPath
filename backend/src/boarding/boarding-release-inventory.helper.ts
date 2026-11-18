/**
 * FR-010 (BP-RELEASE-AC-001): the closed, frozen inventory of every boarding
 * operation compiled into BoardingModule, including the legacy `/boarding/**`
 * dormitory, room, allocation, catering, mess and warden routes.
 *
 * FIRST_SCHOOL_PORTAL_V1 enables none of the nine boarding requirements, so
 * every entry is `disabled`. This file is evidence, not an admission envelope:
 * it has no field, environment switch or lookup that can enable an operation.
 * Per-operation admission is LB-35 / ADR-007 and is not shipped; until then the
 * global ReleaseAdmissionGuard blanket 503 is the containment (O-53-4).
 *
 * FR-010.spec.ts reflects Nest route metadata from every BoardingModule
 * controller and fails if a compiled route has no entry here (or an entry has
 * no route), so a new boarding route cannot ship without being inventoried.
 */
export type BoardingReleaseHttpMethod =
  'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface BoardingReleaseOperation {
  readonly controller: string;
  readonly handler: string;
  readonly method: BoardingReleaseHttpMethod;
  /** Full path without leading slash, e.g. `boarding/placements/:id/end`. */
  readonly path: string;
  /** Always 'disabled': no boarding operation is in FIRST_SCHOOL_PORTAL_V1. */
  readonly admission: 'disabled';
}

type Row = readonly [string, string, BoardingReleaseHttpMethod, string];

const ROWS: readonly Row[] = [
  // Legacy dormitory routes
  ['BoardingController', 'createDormitory', 'POST', 'boarding/dormitories'],
  ['BoardingController', 'findAllDormitories', 'GET', 'boarding/dormitories'],
  ['BoardingController', 'findDormitory', 'GET', 'boarding/dormitories/:id'],
  [
    'BoardingController',
    'updateDormitory',
    'PATCH',
    'boarding/dormitories/:id',
  ],
  [
    'BoardingController',
    'deleteDormitory',
    'DELETE',
    'boarding/dormitories/:id',
  ],
  // Legacy rooms
  ['BoardingRoomsController', 'createRoom', 'POST', 'boarding/rooms'],
  ['BoardingRoomsController', 'findAllRooms', 'GET', 'boarding/rooms'],
  ['BoardingRoomsController', 'updateRoom', 'PATCH', 'boarding/rooms/:id'],
  ['BoardingRoomsController', 'deleteRoom', 'DELETE', 'boarding/rooms/:id'],
  // Leave requests and review
  [
    'BoardingExeatMessController',
    'createExeat',
    'POST',
    'boarding/leave-requests',
  ],
  [
    'BoardingExeatMessController',
    'findExeats',
    'GET',
    'boarding/leave-requests',
  ],
  [
    'BoardingExeatReviewController',
    'decideLeave',
    'POST',
    'boarding/leave-requests/:id/decision',
  ],
  [
    'BoardingExeatReviewController',
    'readCustodySnapshot',
    'GET',
    'boarding/leave-requests/:id/custody-snapshot',
  ],
  [
    'BoardingExeatReviewController',
    'recordCustodyReview',
    'POST',
    'boarding/leave-requests/:id/custody-review',
  ],
  [
    'BoardingLeaveReviewController',
    'appealLeaveDecision',
    'POST',
    'boarding/leave-decisions/:id/appeal',
  ],
  [
    'BoardingLeaveReviewController',
    'correctLeaveDecision',
    'POST',
    'boarding/leave-decisions/:id/correction',
  ],
  [
    'BoardingLeavePolicyController',
    'publishLeavePolicy',
    'POST',
    'boarding/leave-policies',
  ],
  // Custody transitions
  [
    'BoardingExeatCustodyController',
    'recordDeparture',
    'POST',
    'boarding/departures',
  ],
  [
    'BoardingExeatCustodyController',
    'recordExeatReturn',
    'POST',
    'boarding/returns',
  ],
  [
    'BoardingReturnReconciliationController',
    'listDiscrepancies',
    'GET',
    'boarding/return-discrepancies',
  ],
  [
    'BoardingReturnReconciliationController',
    'resolveDiscrepancy',
    'POST',
    'boarding/return-discrepancies/:id/resolve',
  ],
  [
    'BoardingReconciliationItemsController',
    'listItems',
    'GET',
    'boarding/reconciliation-items',
  ],
  [
    'BoardingReconciliationItemsController',
    'resolveItem',
    'POST',
    'boarding/reconciliation-items/:id/resolve',
  ],
  [
    'BoardingHandoverController',
    'createRecipientAuthorization',
    'POST',
    'boarding/recipient-authorizations',
  ],
  [
    'BoardingHandoverController',
    'disputeRecipientAuthorization',
    'POST',
    'boarding/recipient-authorizations/:id/dispute',
  ],
  [
    'BoardingHandoverController',
    'recordHandover',
    'POST',
    'boarding/handovers',
  ],
  // Welfare
  [
    'BoardingWelfareEventController',
    'recordWelfareEvent',
    'POST',
    'boarding/welfare-events',
  ],
  [
    'BoardingWelfareEventController',
    'listWelfareEvents',
    'GET',
    'boarding/welfare-events',
  ],
  // Placement
  [
    'BoardingPlacementPolicyController',
    'configurePolicy',
    'POST',
    'boarding/placement-policies',
  ],
  [
    'BoardingPlacementsController',
    'placeLearner',
    'POST',
    'boarding/placements',
  ],
  [
    'BoardingPlacementsController',
    'endPlacement',
    'POST',
    'boarding/placements/:id/end',
  ],
  [
    'BoardingPlacementListController',
    'listPlacements',
    'GET',
    'boarding/placements',
  ],
  // Legacy mess and stats
  ['BoardingMessController', 'createMessBill', 'POST', 'boarding/mess-bills'],
  ['BoardingMessController', 'findMessBills', 'GET', 'boarding/mess-bills'],
  [
    'BoardingMessController',
    'updateMessBill',
    'PATCH',
    'boarding/mess-bills/:id',
  ],
  ['BoardingMessController', 'getStats', 'GET', 'boarding/stats'],
  // Legacy bed allocations
  [
    'BoardingAllocationsController',
    'endAllocation',
    'POST',
    'boarding/allocations/:id/end',
  ],
  [
    'BoardingAllocationsController',
    'updateAllocationStatus',
    'PATCH',
    'boarding/allocations/:id',
  ],
  [
    'BoardingAllocationsController',
    'findAllocations',
    'GET',
    'boarding/allocations',
  ],
  // Legacy university hostels
  ['BoardingHostelsController', 'findAll', 'GET', 'boarding/hostels'],
  // Legacy catering
  ['BoardingCateringController', 'getStats', 'GET', 'boarding/catering/stats'],
  [
    'BoardingCateringController',
    'listMealPlans',
    'GET',
    'boarding/catering/meal-plans',
  ],
  [
    'BoardingCateringController',
    'createMealPlan',
    'POST',
    'boarding/catering/meal-plans',
  ],
  [
    'BoardingCateringController',
    'listInventory',
    'GET',
    'boarding/catering/inventory',
  ],
  [
    'BoardingCateringController',
    'listDietaryRequirements',
    'GET',
    'boarding/catering/dietary-requirements',
  ],
  // Legacy warden
  ['BoardingWardenController', 'getStats', 'GET', 'boarding/warden/stats'],
  ['BoardingWardenController', 'listHouses', 'GET', 'boarding/houses'],
  ['BoardingWardenController', 'listAttendance', 'GET', 'boarding/attendance'],
  [
    'BoardingWardenController',
    'listAllocations',
    'GET',
    'boarding/warden/allocations',
  ],
  [
    'BoardingWardenController',
    'createAllocation',
    'POST',
    'boarding/warden/allocations',
  ],
  [
    'BoardingWardenController',
    'transitionAllocation',
    'PATCH',
    'boarding/warden/allocations/:id',
  ],
  // Dormitory dashboard, occupancy, roll call
  [
    'BoardingDashboardController',
    'dashboard',
    'GET',
    'boarding/dormitories/:id/dashboard',
  ],
  [
    'BoardingOccupancyController',
    'record',
    'POST',
    'boarding/occupancy-observations',
  ],
  [
    'BoardingOccupancyController',
    'occupancy',
    'GET',
    'boarding/dormitories/:id/occupancy',
  ],
  ['BoardingRollCallController', 'open', 'POST', 'boarding/roll-calls'],
  ['BoardingRollCallController', 'submit', 'PUT', 'boarding/roll-calls/:id'],
  ['BoardingRollCallController', 'read', 'GET', 'boarding/roll-calls/:id'],
];

export const BOARDING_RELEASE_INVENTORY: readonly BoardingReleaseOperation[] =
  Object.freeze(
    ROWS.map(([controller, handler, method, path]) =>
      Object.freeze({
        controller,
        handler,
        method,
        path,
        admission: 'disabled' as const,
      }),
    ),
  );

/** Stable key used by the inventory proof: `METHOD path controller.handler`. */
export function boardingReleaseOperationKey(
  operation: Pick<
    BoardingReleaseOperation,
    'controller' | 'handler' | 'method' | 'path'
  >,
): string {
  return `${operation.method} ${operation.path} ${operation.controller}.${operation.handler}`;
}
