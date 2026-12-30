/** University registration policy screen; only a live grant opens it. */
import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

const RegistrationPoliciesPage = lazyWithRetry(
  () => import("@/pages/university/governance/registration/RegistrationPoliciesPage"),
  "RegistrationPoliciesPage",
);

export const registrationGovernanceRoutes: RouteObject[] = [
  rbacRoute("/university/governance/registration", RegistrationPoliciesPage),
];
