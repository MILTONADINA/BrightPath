/**
 * Orchestrator hook — composes profile, academic, and config sub-hooks.
 */
import { useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useAcademicYears, useCreateAcademicYear, useCreateTerm } from "@/hooks/useAcademicData";
import { useSchoolSettingsProfile } from "./useSchoolSettingsProfile";
import { useSchoolSettingsConfig } from "./useSchoolSettingsConfig";

export type { SchoolProfileForm } from "./useSchoolSettingsProfile";
export type { CommunicationSettingsForm, PrivacySettingsForm, LocalizationSettingsForm } from "./useSchoolSettingsConfig";

export interface TermFormEntry { termNumber: number; name: string; startDate: string; endDate: string; }

export function useSchoolSettings() {
  const profileHook = useSchoolSettingsProfile();
  const configHook = useSchoolSettingsConfig();
  const { profile } = useAuth();

  // Academic Calendar
  const { data: academicYears } = useAcademicYears();
  const { mutateAsync: createAcademicYear } = useCreateAcademicYear();
  const { mutateAsync: createTerm } = useCreateTerm();
  const [academicYearName, setAcademicYearName] = useState("");
  const [terms, setTerms] = useState<TermFormEntry[]>([
    { termNumber: 1, name: "Term 1", startDate: "", endDate: "" },
    { termNumber: 2, name: "Term 2", startDate: "", endDate: "" },
    { termNumber: 3, name: "Term 3", startDate: "", endDate: "" },
  ]);
  const selectedYear = academicYears?.[0];

  const handleUpdateCalendar = async () => {
    try {
      if (!selectedYear && academicYearName) {
        await createAcademicYear({ name: academicYearName, start_date: terms[0]?.startDate || new Date().toISOString(), end_date: terms[terms.length - 1]?.endDate || new Date().toISOString(), is_current: true, status: "active", tenant_id: profile?.tenant_id || "" });
      }
      for (const term of terms) {
        if (term.startDate && term.endDate) {
          await createTerm({ name: term.name, number: term.termNumber, start_date: term.startDate, end_date: term.endDate, academic_year_id: selectedYear?.id || "", tenant_id: profile?.tenant_id || "", is_current: term.termNumber === 1 });
        }
      }
      toast.success("Academic calendar updated");
    } catch { toast.error("Failed to update calendar"); }
  };

  return {
    ...profileHook,
    ...configHook,
    academicYears, academicYearName, setAcademicYearName,
    terms, setTerms, selectedYear,
    handleUpdateCalendar,
  };
}
