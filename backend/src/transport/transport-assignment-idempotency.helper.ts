import { Prisma } from '@prisma/client';

/**
 * R77-05: the open (end_date null) driver↔vehicle assignment for a tenant, used
 * to short-circuit a double-clicked assignDriverToVehicle — otherwise the
 * close-then-recreate would churn the assignment history with a spurious
 * zero-duration row plus a new open one.
 */
export function findOpenDriverVehicle(
  tx: Prisma.TransactionClient,
  driverId: string,
  vehicleId: string,
  tenantId: string,
) {
  return tx.driver_vehicle_assignments.findFirst({
    where: {
      driver_id: driverId,
      vehicle_id: vehicleId,
      tenant_id: tenantId,
      end_date: null,
    },
  });
}
