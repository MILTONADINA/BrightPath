/**
 * Navigation items for support, services, and dashboard fallback roles
 *
 * ScienceIcon, ShoppingCartIcon, RestaurantIcon are used for
 * dashboard fallback branches gated by canAccessRoute() checks; they must
 * still be importable so the module loads even if those branches never run.
 */

import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BuildIcon from "@mui/icons-material/Build";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DashboardIcon from "@mui/icons-material/Dashboard";
import DescriptionIcon from "@mui/icons-material/Description";
import DirectionsBusIcon from "@mui/icons-material/DirectionsBus";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import FavoriteIcon from "@mui/icons-material/Favorite";
import HomeIcon from "@mui/icons-material/Home";
import InventoryIcon from "@mui/icons-material/Inventory";
import LocalLibraryIcon from "@mui/icons-material/LocalLibrary";
import RestaurantIcon from "@mui/icons-material/Restaurant";
import SchoolIcon from "@mui/icons-material/School";
import ScienceIcon from "@mui/icons-material/Science";
import SecurityIcon from "@mui/icons-material/Security";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";
import TimelineIcon from "@mui/icons-material/Timeline";

import type { AddItemFn, CanAccessRouteFn } from "./types";

export function addSupportNavItems(addItem: AddItemFn, canAccessRoute: CanAccessRouteFn): void {
  if (canAccessRoute("/university/governance/registration")) addItem({ label: "Registration Policies", href: "/university/governance/registration", icon: DescriptionIcon });
  if (canAccessRoute("/university/governance/qualifications")) addItem({ label: "Qualification Policies", href: "/university/governance/qualifications", icon: DescriptionIcon });
  // Nurse
  if (canAccessRoute("/nurse/dashboard")) {
    addItem({
      label: "Nurse Station",
      href: "/nurse/dashboard",
      icon: DashboardIcon,
    });
    addItem({
      label: "Medical Records",
      href: "/nurse/records",
      icon: DescriptionIcon,
    });
    addItem({
      label: "Clinic Visits",
      href: "/nurse/visits",
      icon: TimelineIcon,
    });
  }

  // Counselor
  if (canAccessRoute("/counselor/dashboard")) {
    addItem({
      label: "Counseling",
      href: "/counselor/dashboard",
      icon: FavoriteIcon,
    });
    addItem({
      label: "Sessions",
      href: "/counselor/sessions",
      icon: CalendarTodayIcon,
    });
    addItem({
      label: "Student Welfare",
      href: "/counselor/welfare",
      icon: FavoriteIcon,
    });
  }

  // Security Officer
  if (canAccessRoute("/security/dashboard")) {
    addItem({
      label: "Security",
      href: "/security/dashboard",
      icon: SecurityIcon,
    });
  }

  // Matron (Boarding)
  if (canAccessRoute("/matron/dashboard")) {
    addItem({
      label: "Matron",
      href: "/matron/dashboard",
      icon: HomeIcon,
    });
  }

  // Warden (Hostel)
  if (canAccessRoute("/warden/dashboard")) {
    addItem({
      label: "Warden",
      href: "/warden/dashboard",
      icon: HomeIcon,
    });
  }

  // Librarian
  if (canAccessRoute("/librarian/dashboard")) {
    addItem({
      label: "Library",
      href: "/librarian/dashboard",
      icon: LocalLibraryIcon,
    });
  }

  // Bursar
  if (canAccessRoute("/bursar/dashboard")) {
    addItem({
      label: "Bursar",
      href: "/bursar/dashboard",
      icon: AttachMoneyIcon,
    });
  }

  // Alumni Officer
  if (canAccessRoute("/alumni/dashboard")) {
    addItem({
      label: "Alumni",
      href: "/alumni/dashboard",
      icon: SchoolIcon,
    });
  }

  // Sports Coach
  if (canAccessRoute("/sports/dashboard")) {
    addItem({
      label: "Sports",
      href: "/sports/dashboard",
      icon: EmojiEventsIcon,
    });
  }

  // Lab Technician
  if (canAccessRoute("/lab/dashboard")) {
    addItem({
      label: "Lab",
      href: "/lab/dashboard",
      icon: ScienceIcon,
    });
  }

  // Transport Officer
  if (canAccessRoute("/transport/dashboard")) {
    addItem({
      label: "Transport",
      href: "/transport/dashboard",
      icon: DirectionsBusIcon,
    });
  }

  // Procurement Officer
  if (canAccessRoute("/procurement/dashboard")) {
    addItem({
      label: "Procurement",
      href: "/procurement/dashboard",
      icon: ShoppingCartIcon,
    });
  }

  // Maintenance Officer
  if (canAccessRoute("/maintenance/dashboard")) {
    addItem({
      label: "Maintenance",
      href: "/maintenance/dashboard",
      icon: BuildIcon,
    });
  }

  // Catering Manager
  if (canAccessRoute("/catering/dashboard")) {
    addItem({
      label: "Catering",
      href: "/catering/dashboard",
      icon: RestaurantIcon,
    });
  }

  // IT Support (feature 20), FR-005: navigation is absent under
  // FIRST_SCHOOL_PORTAL_V1. The /it/dashboard route is mounted but server-denied;
  // there is no client-side profile signal to gate a nav entry on, and no client
  // flag may enable one. Add the entry only with a server-issued profile signal.

  // Store Keeper
  if (canAccessRoute("/stores/dashboard")) {
    addItem({
      label: "Stores",
      href: "/stores/dashboard",
      icon: InventoryIcon,
    });
  }
}

export function addFallbackNavItem(
  addItem: AddItemFn,
  canAccessRoute: CanAccessRouteFn,
  itemsLength: number
): void {
  // Fallback to generic dashboard only if no other dashboards added
  if (itemsLength === 0 && canAccessRoute("/dashboard")) {
    addItem({
      label: "Dashboard",
      href: "/dashboard",
      icon: DashboardIcon,
    });
  }
}
