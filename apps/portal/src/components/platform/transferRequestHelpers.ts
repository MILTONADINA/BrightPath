/**
 * Helper functions for PrincipalTransferRequests
 */
import type { TransferRequest } from "@/lib/api/platform";

export function partitionRequests(requests: TransferRequest[] | undefined) {
  const pendingRequests = requests?.filter((r) => r.status === "pending") || [];
  const reviewedRequests = requests?.filter((r) => r.status !== "pending") || [];
  return { pendingRequests, reviewedRequests };
}
