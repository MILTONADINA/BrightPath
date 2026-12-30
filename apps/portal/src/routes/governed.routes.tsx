/** Governed request-and-review screens; only a live grant opens them. */
import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

const AlumniPoliciesPage = lazyWithRetry(
  () => import("@/pages/alumni/policies/AlumniPoliciesPage"),
  "AlumniPoliciesPage",
);

export const governedRoutes: RouteObject[] = [
  rbacRoute("/admin/alumni-policies", AlumniPoliciesPage),
];
