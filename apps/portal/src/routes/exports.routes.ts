/**
 * Feature 52 (BPB-API-COHORT-EXPORT) export routes: /exports and /exports/:id.
 * Registered only while the cohort-export build gate is open; OFF by default because no
 * V1 profile enables exports (OWNER-EXPORT-001 Option A). Even when registered, the
 * RBAC route check and the backend capability check stay deny-by-default until
 * OWNER-GRANT-001 decides who holds export capabilities.
 */

import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { cohortExportsBuildEnabled } from "@/lib/cohort-exports/flag";
import { rbacRoute } from "./route-helpers";

const ExportsListPage = lazyWithRetry(() => import("@/pages/exports/ExportsListPage"), "ExportsListPage");
const ExportStatusPage = lazyWithRetry(() => import("@/pages/exports/ExportStatusPage"), "ExportStatusPage");

export function cohortExportRoutes(): RouteObject[] {
  if (!cohortExportsBuildEnabled()) return [];
  return [
    rbacRoute("/exports", ExportsListPage),
    rbacRoute("/exports/:id", ExportStatusPage),
  ];
}
