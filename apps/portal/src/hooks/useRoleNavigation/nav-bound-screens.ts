/**
 * Feature 41 FR-010.a: entries for bound screens that no role block lists.
 *
 * Each entry is a candidate only. The sidebar keeps it when the screen's
 * existing NAV_OPERATION_BINDINGS id is admitted (filterNavigation), so no role
 * label opens or hides it and no binding is added here.
 */
import AccountBalanceIcon from "@mui/icons-material/AccountBalance";
import AddBusinessIcon from "@mui/icons-material/AddBusiness";
import DomainIcon from "@mui/icons-material/Domain";
import ForwardToInboxIcon from "@mui/icons-material/ForwardToInbox";
import GroupsIcon from "@mui/icons-material/Groups";
import PersonAddIcon from "@mui/icons-material/PersonAdd";

import type { AddItemFn, CanAccessRouteFn, NavItem } from "./types";

const BOUND_SCREENS: readonly NavItem[] = [
  { label: "Tenant Provisioning", href: "/platform-admin/tenants/provisioning", icon: AddBusinessIcon },
  { label: "Administrator Invitations", href: "/platform-admin/administrator-invitations", icon: ForwardToInboxIcon },
  { label: "Staff Invitations", href: "/identity/invitations", icon: PersonAddIcon },
  { label: "Classes and Cohorts", href: "/academic/cohort-versions", icon: GroupsIcon },
  // FR-009c: the tenant owner's screens, shown only to the live owner of record.
  { label: "School records", href: "/owner/schools/topology", icon: AccountBalanceIcon },
  { label: "Web address and domain", href: "/owner/settings/domain", icon: DomainIcon },
];

export function addBoundScreenNavItems(addItem: AddItemFn, canAccessRoute: CanAccessRouteFn): void {
  for (const item of BOUND_SCREENS) {
    if (canAccessRoute(item.href)) addItem(item);
  }
}
