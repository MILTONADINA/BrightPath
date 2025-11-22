import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { withCors } from "../_shared/cors-guard.ts";

serve(withCors(async (req) => {

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    console.log("Checking for assessments scheduled for release...");

    const today = new Date().toISOString().split("T")[0];

    const { data: assessments, error: fetchError } = await supabase
      .from("assessments")
      .select(`
        id,
        name,
        class_section_id,
        term_id,
        released_at
      `)
      .eq("status", "verified")
      .is("released_at", null)
      .lte("date", today);

    if (fetchError) throw fetchError;

    console.log(`Found ${assessments?.length || 0} assessments to release`);

    let releasedCount = 0;
    let notificationsSent = 0;

    for (const assessment of assessments || []) {
      const { error: updateError } = await supabase
        .from("assessments")
        .update({
          status: "released",
          released_at: new Date().toISOString(),
          released_by: null,
        })
        .eq("id", assessment.id);

      if (updateError) {
        console.error(`Failed to release assessment ${assessment.id}:`, updateError);
        continue;
      }

      releasedCount++;

      // Get enrolled students - !inner makes this a direct object, not array
      const { data: enrollments } = await supabase
        .from("enrollments")
        .select("student_id, students!inner(profile_id, profiles!inner(full_name, email))")
        .eq("class_section_id", assessment.class_section_id);

      // Process enrollments with proper typing
      if (enrollments && Array.isArray(enrollments)) {
        for (const enrollment of enrollments) {
          const student = enrollment.students as any;
          const profile = student?.profiles as any;
          
          if (student?.profile_id && profile) {
            const { error: notifError } = await supabase.from("notifications").insert({
              recipient_id: student.profile_id,
              subject: "Grades Released",
              body: `Grades for ${assessment.name} have been released. Please check the parent portal.`,
              channel: "email",
              tenant_id: null,
            });

            if (!notifError) notificationsSent++;
          }
        }
      }
    }

    console.log(`Released ${releasedCount} assessments, sent ${notificationsSent} notifications`);

    return new Response(
      JSON.stringify({
        success: true,
        releasedCount,
        notificationsSent,
      }),
      {
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in scheduled grade release:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}));
