/** Governed request-and-review screens; only a live grant opens them. */
import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

const AlumniPoliciesPage = lazyWithRetry(
  () => import("@/pages/alumni/policies/AlumniPoliciesPage"),
  "AlumniPoliciesPage",
);

const TvetGovernedPage = lazyWithRetry(
  () => import("@/pages/tvet/governed/TvetGovernedPage"),
  "TvetGovernedPage",
);

const FundAllocationPage = lazyWithRetry(
  () => import("@/pages/alumni/fund-allocation/FundAllocationPage"),
  "FundAllocationPage",
);

export const governedRoutes: RouteObject[] = [
  rbacRoute("/admin/alumni-policies", AlumniPoliciesPage),
  rbacRoute("/tvet/governed-records", TvetGovernedPage),
  rbacRoute("/admin/fund-allocation", FundAllocationPage),
];
