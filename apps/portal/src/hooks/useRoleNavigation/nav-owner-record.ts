/**
 * Feature 41 FR-009c: the tenant owner's screens. No role label enters: the
 * route guard and the sidebar filter both require the projected operation.
 */
import DomainIcon from "@mui/icons-material/Domain";
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import type { AddItemFn, CanAccessRouteFn } from "./types";

export function addOwnerRecordNavItems(addItem: AddItemFn, canAccessRoute: CanAccessRouteFn): void {
  if (canAccessRoute("/owner/schools/topology")) {
    addItem({ label: "School records", href: "/owner/schools/topology", icon: AccountBalanceIcon });
  }
  if (canAccessRoute("/owner/settings/domain")) {
    addItem({ label: "Web address and domain", href: "/owner/settings/domain", icon: DomainIcon });
  }
}
