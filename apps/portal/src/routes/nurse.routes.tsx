import { RouteObject } from "react-router-dom";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { lazyWithRetry } from "@/utils/lazyWithRetry";

const NurseDashboard = lazyWithRetry(
  () => import("@/pages/nurse/NurseDashboard"),
  "NurseDashboard"
);
const MedicalRecords = lazyWithRetry(
  () => import("@/pages/nurse/MedicalRecords"),
  "MedicalRecords"
);
const ClinicVisits = lazyWithRetry(
  () => import("@/pages/nurse/ClinicVisits"),
  "ClinicVisits"
);

export const nurseRoutes: RouteObject[] = [
    {
        path: "nurse",
        element: <ProtectedRoute allowedRoles={["nurse", "admin"]} />,
        children: [
            {
                path: "dashboard",
                element: <NurseDashboard />,
            },
            {
                path: "records",
                element: <MedicalRecords />,
            },
            {
                path: "visits",
                element: <ClinicVisits />,
            },
            // Redirect /nurse to /nurse/dashboard
            {
                path: "",
                element: <NurseDashboard />,
            }
        ],
    },
];
