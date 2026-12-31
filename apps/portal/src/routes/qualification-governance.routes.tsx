/** University qualification records screen; only a live grant opens it. */
import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

const QualificationsPage = lazyWithRetry(
  () => import("@/pages/university/governance/qualifications/QualificationsPage"),
  "QualificationsPage",
);

export const qualificationGovernanceRoutes: RouteObject[] = [
  rbacRoute("/university/governance/qualifications", QualificationsPage),
];
