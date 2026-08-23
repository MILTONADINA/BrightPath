/**
 * Orchestrator hook — composes profile, academic, and config sub-hooks.
 */
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  useAcademicYears,
  useCreateAcademicYear,
  useCreateTerm,
  useTerms,
  useUpdateTerm,
} from "@/hooks/useAcademicData";
import { useSchoolSettingsProfile } from "./useSchoolSettingsProfile";
import { useSchoolSettingsConfig } from "./useSchoolSettingsConfig";
import { NEW_CALENDAR_TERM_SCAFFOLD, toTermFormEntries } from "./school-settings-terms";

export type { SchoolProfileForm } from "./useSchoolSettingsProfile";
export type { CommunicationSettingsForm, PrivacySettingsForm, LocalizationSettingsForm } from "./useSchoolSettingsConfig";
export type { TermFormEntry } from "./school-settings-terms";

import type { TermFormEntry } from "./school-settings-terms";

export function useSchoolSettings() {
  const profileHook = useSchoolSettingsProfile();
  const configHook = useSchoolSettingsConfig();
  const { profile } = useAuth();

  // Academic Calendar
  const { data: academicYears, isLoading: yearsLoading } = useAcademicYears();
  const { mutateAsync: createAcademicYear } = useCreateAcademicYear();
  const { mutateAsync: createTerm } = useCreateTerm();
  const { mutateAsync: updateTerm } = useUpdateTerm();
  // The CURRENT year, not "whichever row came back first".
  const selectedYear =
    academicYears?.find((y) => y.is_current) ?? academicYears?.[0];
  const { data: existingTerms, isLoading: termsLoading } = useTerms(selectedYear?.id);

  const [academicYearName, setAcademicYearName] = useState("");
  // INV-TRUTH-002: this used to be seeded with three invented literals
  // ("Term 1/2/3", blank dates) that were never hydrated from the tenant. A
  // school with 2 or 4 configured terms saw three terms it had never authored,
  // and Update Academic Calendar CREATED them as new rows. The editor now shows
  // nothing until the real terms have loaded, and shows a blank scaffold only
  // when the reads have confirmed the tenant has no calendar at all.
  const [terms, setTerms] = useState<TermFormEntry[]>([]);
  const isLoadingAcademic = yearsLoading || (!!selectedYear && termsLoading);

  // Hydrate once per academic year; a later edit by the operator is not undone
  // by a background refetch of the same year.
  const hydratedYearRef = useRef<string | null>(null);
  useEffect(() => {
    if (isLoadingAcademic) return;
    const yearKey = selectedYear?.id ?? "__none__";
    if (hydratedYearRef.current === yearKey) return;
    hydratedYearRef.current = yearKey;
    setAcademicYearName(selectedYear?.name ?? "");
    const hydrated = toTermFormEntries(existingTerms);
    setTerms(
      hydrated.length > 0
        ? hydrated
        : // No academic year and no terms: the operator is authoring a brand
          // new calendar, so an empty scaffold is a form, not a claim about
          // this tenant's data. With a year already configured we show its real
          // (possibly zero) terms rather than inventing three.
          selectedYear
          ? []
          : NEW_CALENDAR_TERM_SCAFFOLD(),
    );
  }, [isLoadingAcademic, selectedYear, existingTerms]);

  const handleUpdateCalendar = async () => {
    try {
      // Capture the academic-year id locally. On a brand-new school the
      // `selectedYear` closure is still undefined (the query has not refetched
      // inside this handler), so we must reuse the id returned by
      // createAcademicYear rather than the stale closure — otherwise every term
      // is posted with academic_year_id: "" and CreateTermDto's @IsUUID() rejects
      // it with a 400.
      let yearId = selectedYear?.id;
      if (!yearId && academicYearName) {
        const created = await createAcademicYear({ name: academicYearName, start_date: terms[0]?.startDate || new Date().toISOString(), end_date: terms[terms.length - 1]?.endDate || new Date().toISOString(), is_current: true, status: "active", tenant_id: profile?.tenant_id || "" });
        yearId = (created as { id?: string })?.id;
      }
      if (!yearId) {
        toast.error("Create an academic year first");
        return;
      }
      for (const term of terms) {
        if (!term.startDate || !term.endDate) continue;
        if (term.id) {
          // An existing term is EDITED. Creating it again duplicated the
          // tenant's real calendar with terms the operator never authored.
          await updateTerm({
            id: term.id,
            data: { name: term.name, start_date: term.startDate, end_date: term.endDate },
          });
          continue;
        }
        // tenant_id is intentionally NOT sent — the backend stamps it from the
        // caller's JWT and CreateTermDto rejects a client tenant_id under the
        // global ValidationPipe (forbidNonWhitelisted) with a 400.
        await createTerm({ name: term.name, number: term.termNumber, start_date: term.startDate, end_date: term.endDate, academic_year_id: yearId, is_current: term.termNumber === 1 });
      }
      toast.success("Academic calendar updated");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update calendar");
    }
  };

  return {
    ...profileHook,
    ...configHook,
    academicYears, academicYearName, setAcademicYearName,
    terms, setTerms, selectedYear,
    isLoadingAcademic,
    handleUpdateCalendar,
  };
}
