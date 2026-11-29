import { RouteObject } from "react-router-dom";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { lazyWithRetry } from "@/utils/lazyWithRetry";

/**
 * Feature 10 FR-009 (LB-06-F15): until an accepted release profile enables a
 * counseling operation its routes, navigation, SDK operations and jobs are
 * ABSENT from the production artifact. FIRST_SCHOOL_PORTAL_V1 enables none.
 *
 * A runtime route filter would still ship every lazy page chunk and the
 * counseling API module, so the table is built by a function that only a
 * statically-true development/test condition reaches. In a release build Vite
 * replaces `import.meta.env.MODE` with a literal, Rollup folds the condition and
 * drops the function, its lazy imports and the modules only they reach
 * (`counseling-bundle.FR-009.test.ts` scans the emitted chunks). Any mode other
 * than an explicit development or test build is a release build, matching
 * `isNonReleaseBuildMode`. The backend guard still denies the operations.
 */
function counselorRouteTable(): RouteObject[] {
  const CounselorDashboard = lazyWithRetry(
    () => import("@/pages/counselor/CounselorDashboard"),
    "CounselorDashboard"
  );
  const CounselingSessions = lazyWithRetry(
    () => import("@/pages/counselor/CounselingSessions"),
    "CounselingSessions"
  );
  const StudentWelfare = lazyWithRetry(
    () => import("@/pages/counselor/StudentWelfare"),
    "StudentWelfare"
  );
  // Feature 10 (counseling confidentiality) screens, US-10.1..US-10.5.
  const CounselingReferralForm = lazyWithRetry(
    () => import("@/pages/counseling/ReferralForm"),
    "CounselingReferralForm"
  );
  const CounselingMyReferrals = lazyWithRetry(
    () => import("@/pages/counseling/MyReferrals"),
    "CounselingMyReferrals"
  );
  const CounselingCaseWorkspace = lazyWithRetry(
    () => import("@/pages/counseling/workspace/CaseWorkspace"),
    "CounselingCaseWorkspace"
  );
  const CounselingReceivedDisclosures = lazyWithRetry(
    () => import("@/pages/counseling/ReceivedDisclosures"),
    "CounselingReceivedDisclosures"
  );

  return [
    {
        path: "counselor",
        element: <ProtectedRoute allowedRoles={["counselor", "admin"]} />,
        children: [
            {
                path: "dashboard",
                element: <CounselorDashboard />,
            },
            {
                path: "sessions",
                element: <CounselingSessions />,
            },
            {
                path: "welfare",
                element: <StudentWelfare />,
            },
            {
                path: "",
                element: <CounselorDashboard />,
            }
        ],
    },
    {
        // Mounted under the "/" protected parent, so these resolve to
        // /portal/counseling/* (feature 10 Screen Requirements). No
        // allowedRoles: FR-007 forbids role-gating any counseling operation.
        // The route only requires an authenticated session; the backend
        // capability plus assignment decides, and every screen renders its
        // denied state on 404/403. No navigation entry points here (FR-009).
        path: "portal/counseling",
        element: <ProtectedRoute />,
        children: [
            { path: "referrals/new", element: <CounselingReferralForm /> },
            { path: "referrals/mine", element: <CounselingMyReferrals /> },
            { path: "cases/:caseId", element: <CounselingCaseWorkspace /> },
            { path: "disclosures/received", element: <CounselingReceivedDisclosures /> },
        ],
    },
  ];
}

const COUNSELING_IN_BUILD =
  import.meta.env.MODE === "development" || import.meta.env.MODE === "test";

export const counselorRoutes: RouteObject[] = COUNSELING_IN_BUILD ? counselorRouteTable() : [];
