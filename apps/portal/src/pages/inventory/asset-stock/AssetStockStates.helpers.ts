import { errorCode } from "@/lib/api/assetStockModel";
import type { DeniedKind } from "./AssetStockStates";

/** Maps a backend error to the state the page shows, or null for a generic error. */
export function deniedKind(error: unknown): DeniedKind | null {
  const code = errorCode(error);
  if (code === "ASSET.CLASS.NOT_ENABLED") return "class";
  if (
    code === "AUTH.ROLE.INSUFFICIENT" ||
    code === "ASSET.SCOPE.LEAF_GRANT_REQUIRED" ||
    code === "RELEASE_AUTHORITY_UNAVAILABLE"
  ) {
    return "grant";
  }
  if (
    code === "ASSET.REGISTER.NOT_FOUND" ||
    code === "STOCK.ITEM.NOT_FOUND" ||
    code === "ASSET.CUSTODY.HANDOVER_NOT_FOUND"
  ) {
    return "notFound";
  }
  return null;
}
