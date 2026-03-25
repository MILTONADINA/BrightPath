/**
 * Vendor route definitions.
 * Includes all /vendor/* routes.
 */

import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

// Vendor lazy imports
const VendorDashboard = lazyWithRetry(() => import("@/pages/vendor/VendorDashboard"), "VendorDashboard");
const PrincipalTransferRequests = lazyWithRetry(() => import("@/pages/vendor/PrincipalTransferRequests"), "PrincipalTransferRequests");

export const vendorRoutes: RouteObject[] = [
  rbacRoute("/vendor", VendorDashboard),
  rbacRoute("/vendor/dashboard", VendorDashboard),
  rbacRoute("/vendor/transfer-requests", PrincipalTransferRequests),
];
