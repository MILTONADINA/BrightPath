import { RouteObject } from "react-router-dom";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import NurseDashboard from "@/pages/nurse/NurseDashboard";
import MedicalRecords from "@/pages/nurse/MedicalRecords";
import ClinicVisits from "@/pages/nurse/ClinicVisits";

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
