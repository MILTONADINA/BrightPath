/**
 * US-38.1 (BP-TRANSPORT-VEHICLE-001): the portal's wording for a server
 * evidence blocker. Split out of `VehicleSafetyRecordsDialog.tsx` so that file
 * exports components only (react-refresh/only-export-components). The portal
 * never says a vehicle is safe or fit: it only lists the server's blockers.
 */
import type { VehicleBlocker } from '@/lib/api/transport/custody-records';

const BLOCKER_TEXT: Record<string, string> = {
  capacity_invalid: 'Capacity is not a valid number of seats',
  policy_unconfigured: 'The school has not configured its required vehicle records',
  capacity_stale: 'Capacity record is out of date',
  evidence_missing: 'Required record missing',
  evidence_expired: 'Required record expired',
};

export function describeVehicleBlocker(blocker: VehicleBlocker): string {
  const base = BLOCKER_TEXT[blocker.code] ?? 'Record not current';
  return blocker.kind ? `${base}: ${blocker.kind}` : base;
}
