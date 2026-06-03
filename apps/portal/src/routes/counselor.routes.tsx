import { RouteObject } from "react-router-dom";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import CounselorDashboard from "@/pages/counselor/CounselorDashboard";
import CounselingSessions from "@/pages/counselor/CounselingSessions";
import StudentWelfare from "@/pages/counselor/StudentWelfare";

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
