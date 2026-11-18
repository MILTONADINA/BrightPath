import { RouteObject } from "react-router-dom";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { lazyWithRetry } from "@/utils/lazyWithRetry";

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

export const counselorRoutes: RouteObject[] = [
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
