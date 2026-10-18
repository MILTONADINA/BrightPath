import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

import { CURRENT_ENROLLMENT_STATUSES } from "../_shared/enrollment-status.ts";

export interface CurrentStudentEnrollment {
  class_section?: {
    name?: string | null;
    grade_levels?: { name?: string | null } | null;
  } | null;
}

interface CurrentEnrollmentResult {
  data: CurrentStudentEnrollment | null;
  error: unknown;
}

/**
 * Load the student's newest live enrollment for the `current_class` label.
 * Historical withdrawn/transferred rows remain available to academic reports,
 * but they must never be presented as the student's current membership.
 */
export async function loadCurrentStudentEnrollment(
  supabase: Pick<SupabaseClient, "from">,
  tenantId: string,
  studentId: string,
): Promise<CurrentEnrollmentResult> {
  const { data, error } = await supabase
    .from("student_enrollments")
    .select("class_section:class_sections(name, grade_levels(name))")
    .eq("student_id", studentId)
    .eq("tenant_id", tenantId)
    .in("status", [...CURRENT_ENROLLMENT_STATUSES])
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .limit(1)
    .maybeSingle();

  return { data: data as CurrentStudentEnrollment | null, error };
}
