/**
 * Navigation items for platform-admin, vendor, and owner roles
 */

import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BusinessIcon from "@mui/icons-material/Business";
import DashboardIcon from "@mui/icons-material/Dashboard";
import DescriptionIcon from "@mui/icons-material/Description";
import InventoryIcon from "@mui/icons-material/Inventory";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import ScheduleIcon from "@mui/icons-material/Schedule";
import SchoolIcon from "@mui/icons-material/School";
import SettingsIcon from "@mui/icons-material/Settings";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import TimelineIcon from "@mui/icons-material/Timeline";
import ToggleOnIcon from "@mui/icons-material/ToggleOn";
import TuneIcon from "@mui/icons-material/Tune";

import type { AddItemFn, CanAccessRouteFn } from "./types";

export function addPlatformOwnerNavItems(addItem: AddItemFn, canAccessRoute: CanAccessRouteFn): void {
  // Platform Admin / Vendor
  if (canAccessRoute("/platform-admin")) {
    addItem({
      label: "Platform",
      href: "/platform-admin/dashboard",
      icon: DashboardIcon,
    });
    addItem({
      label: "Tenants",
      href: "/platform-admin/tenants",
      icon: BusinessIcon,
    });
    addItem({
      label: "Subscriptions",
      href: "/platform-admin/subscriptions",
      icon: InventoryIcon,
    });
    addItem({
      label: "Transfers",
      href: "/platform-admin/transfers",
      icon: ManageAccountsIcon,
    });
    addItem({
      label: "Presets",
      href: "/platform-admin/presets",
      icon: TuneIcon,
    });
    addItem({
      label: "Feature Flags",
      href: "/platform-admin/feature-flags",
      icon: ToggleOnIcon,
    });
    addItem({
      label: "Audit Logs",
      href: "/platform-admin/audit-logs",
      icon: DescriptionIcon,
    });
  }
  // Feature 95 US-95.2: operator job schedules (control plane only).
  if (canAccessRoute("/platform/job-schedules")) {
    addItem({
      label: "Job Schedules",
      href: "/platform/job-schedules",
      icon: ScheduleIcon,
    });
  }

  // Feature 93 FR-017: subscription policy drafts and publications.
  if (canAccessRoute("/platform/subscription-policies")) {
    addItem({
      label: "Subscription Policies",
      href: "/platform/subscription-policies",
      icon: DescriptionIcon,
    });
  }

  // INV-AUTHZ-011: the assignable vendor role owns registered vendor routes;
  // it must not inherit a platform-only home or receive an empty sidebar.
  if (canAccessRoute("/vendor")) {
    addItem({
      label: "Vendor",
      href: "/vendor/dashboard",
      icon: DashboardIcon,
    });
    addItem({
      label: "Transfer Requests",
      href: "/vendor/transfer-requests",
      icon: SwapHorizIcon,
    });
  }

  // Owner
  if (canAccessRoute("/owner/dashboard")) {
    addItem({
      label: "Owner",
      href: "/owner/dashboard",
      icon: DashboardIcon,
    });
    addItem({ label: "Schools", href: "/owner/schools", icon: SchoolIcon });
    addItem({
      label: "Assign Principals",
      href: "/owner/assign-principals",
      icon: ManageAccountsIcon,
    });
    addItem({
      label: "Transfers",
      href: "/owner/transfer-requests",
      icon: SwapHorizIcon,
    });
    addItem({ label: "Billing", href: "/owner/billing", icon: AttachMoneyIcon });
    addItem({ label: "Settings", href: "/owner/settings", icon: SettingsIcon });
  }

  if (canAccessRoute("/org/dashboard")) {
    addItem({
      label: "Organization",
      href: "/org/dashboard",
      icon: BusinessIcon,
    });
    addItem({
      label: "Network Analytics",
      href: "/org/network-analytics",
      icon: TimelineIcon,
    });
  }
}
