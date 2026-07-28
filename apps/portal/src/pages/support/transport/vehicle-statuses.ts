/**
 * Vehicle statuses that mean the vehicle can be assigned to a trip.
 *
 * `active` is the Prisma/backend default and the value backend transport logic
 * treats as operational. `available` is the legacy portal value that the
 * free-form status DTO still accepts. Keeping both here prevents default-created
 * `active` vehicles from disappearing from Schedule Trip's dropdown, which left
 * transport officers unable to schedule any trip.
 */
export const SCHEDULABLE_VEHICLE_STATUSES: ReadonlySet<string> = new Set([
  "active",
  "available",
]);
