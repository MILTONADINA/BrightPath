/** University research governance screens; only a live grant opens them. */
import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

const ResearchPoliciesPage = lazyWithRetry(
  () => import("@/pages/university/governance/research/ResearchPoliciesPage"),
  "ResearchPoliciesPage",
);

export const researchGovernanceRoutes: RouteObject[] = [
  rbacRoute("/university/governance/research", ResearchPoliciesPage),
];
