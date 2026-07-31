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
];
