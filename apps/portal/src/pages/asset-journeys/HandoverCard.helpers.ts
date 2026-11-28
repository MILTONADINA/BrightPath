import type { AsjHandover, AsjReservation } from "@/lib/api/asset-journeys";
import type { HandoverDisplayState } from "./HandoverCard";

/** Pure state derivation; `now` is injectable for tests. */
export function handoverDisplayState(
  reservation: AsjReservation | null,
  handover: AsjHandover | null,
  conflict: boolean,
  now: Date = new Date(),
): HandoverDisplayState | null {
  if (conflict || handover?.state === "CONFLICT") return "Conflict";
  if (handover) {
    if (handover.state === "ACKNOWLEDGED") return "Acknowledged";
    if (handover.state === "EXPIRED") return "Expired";
    const expires = Date.parse(handover.expires_at);
    if (Number.isFinite(expires) && expires < now.getTime()) return "Expired";
    return "Awaiting acknowledgement";
  }
  if (reservation?.state === "RESERVED") return "Reserved";
  if (reservation?.state === "EXPIRED") return "Expired";
  return null;
}
