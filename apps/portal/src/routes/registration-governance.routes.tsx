/** University governance screens; only a live grant opens them. */
import { RouteObject } from "react-router-dom";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { rbacRoute } from "./route-helpers";

const RegistrationPoliciesPage = lazyWithRetry(
  () => import("@/pages/university/governance/registration/RegistrationPoliciesPage"),
  "RegistrationPoliciesPage",
);
const QualificationPoliciesPage = lazyWithRetry(
  () => import("@/pages/university/governance/qualifications/QualificationPoliciesPage"),
  "QualificationPoliciesPage",
);

export const registrationGovernanceRoutes: RouteObject[] = [
  rbacRoute("/university/governance/registration", RegistrationPoliciesPage),
  rbacRoute("/university/governance/qualifications", QualificationPoliciesPage),
];
