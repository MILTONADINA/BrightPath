/**
 * Types and constants for PrefectDialog.
 * Extracted to keep the .tsx file as a component-only export
 * (required by react-refresh/only-export-components).
 */

import type { PrefectBoardMember } from "@/lib/api/institution";

export const SCHOOL_POSITIONS = [
  "Head Boy",
  "Head Girl",
  "Deputy Head Boy",
  "Deputy Head Girl",
  "Games Captain",
  "Library Prefect",
  "Dining Hall Prefect",
  "Chapel Prefect",
  "Entertainment Prefect",
];

export const HOUSE_POSITIONS = [
  "House Captain",
  "House Vice-Captain",
  "House Prefect",
];

export const HOUSES = ["Eagles", "Hawks", "Falcons", "Lions"];

export interface PrefectFormData {
  student_id: string;
  position: string;
  category: PrefectBoardMember["category"];
  house_name: string;
  responsibilities: string;
  appointed_date: string;
}

/** INV-TIME-001: caller supplies the tenant day for prefect_board.appointed_date. */
export const emptyPrefectForm = (appointedDate: string): PrefectFormData => ({
  student_id: "",
  position: "",
  category: "school",
  house_name: "",
  responsibilities: "",
  appointed_date: appointedDate,
});
