import { RouteObject } from "react-router-dom";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { lazyWithRetry } from "@/utils/lazyWithRetry";
import { isClinicalSurfaceAdmitted } from "@/lib/clinical/clinical-release-gate";
import { CLINICAL_ROUTE_SEGMENTS } from "@/lib/clinical/clinical-paths";
import { clinicalActionRoutes } from "./clinical-actions.routes";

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

// Feature 07 clinical screens: lazy chunks, never in the shared app shell.
const ClinicalEncounterList = lazyWithRetry(
  () => import("@/pages/clinical/encounters/ClinicalEncounterList"),
  "ClinicalEncounterList"
);
const ClinicalEncounterDetail = lazyWithRetry(
  () => import("@/pages/clinical/encounters/ClinicalEncounterDetail"),
  "ClinicalEncounterDetail"
);
const MedicationOrderPage = lazyWithRetry(
  () => import("@/pages/clinical/medication/MedicationOrderPage"),
  "MedicationOrderPage"
);
const MedicationAdministrationPage = lazyWithRetry(
  () => import("@/pages/clinical/medication/MedicationAdministrationPage"),
  "MedicationAdministrationPage"
);

/**
 * FR-009 (BP-RELEASE-AC-001): while the release profile admits no clinical
 * operation the clinical routes are absent, not merely hidden. The gate is
 * deny-by-default (`clinical-release-gate.ts`); no navigation entry links
 * here. The server independently answers a typed denial for each operation.
 */
export function clinicalRouteChildren(admitted = isClinicalSurfaceAdmitted()): RouteObject[] {
  if (!admitted) return [];
  return [
    { path: CLINICAL_ROUTE_SEGMENTS.encounters, element: <ClinicalEncounterList /> },
    { path: CLINICAL_ROUTE_SEGMENTS.encounterDetail, element: <ClinicalEncounterDetail /> },
    { path: CLINICAL_ROUTE_SEGMENTS.medicationOrderNew, element: <MedicationOrderPage /> },
    {
      path: CLINICAL_ROUTE_SEGMENTS.medicationAdministration,
      element: <MedicationAdministrationPage />,
    },
    ...clinicalActionRoutes,
  ];
}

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
            ...clinicalRouteChildren(),
            // Redirect /nurse to /nurse/dashboard
            {
                path: "",
                element: <NurseDashboard />,
            }
        ],
    },
];
