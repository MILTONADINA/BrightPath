/**
 * Constants for DataToolsTemplates.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

import {
  downloadStudentsTemplate,
  downloadStaffTemplate,
  downloadClassesTemplate,
  downloadFeesTemplate,
} from "@/lib/templates/csv-templates";

export const TEMPLATES = [
  {
    name: "Students Import",
    type: "students",
    description: "Bulk import student records with guardian info",
    download: downloadStudentsTemplate,
  },
  {
    name: "Staff Import",
    type: "staff",
    description: "Bulk import staff with roles and departments",
    download: downloadStaffTemplate,
  },
  {
    name: "Classes & Sections",
    type: "classes",
    description: "Import class structures and sections",
    download: downloadClassesTemplate,
  },
  {
    name: "Fee Structures",
    type: "fees",
    description: "Import fee profiles and structures",
    download: downloadFeesTemplate,
  },
];
