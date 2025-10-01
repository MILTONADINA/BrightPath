import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    console.log("Checking for assessments scheduled for release...");

    // Find assessments scheduled for release today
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
      // Release the assessment
      const { error: updateError } = await supabase
        .from("assessments")
        .update({
          status: "released",
          released_at: new Date().toISOString(),
          released_by: null, // System release
        })
        .eq("id", assessment.id);

      if (updateError) {
        console.error(`Failed to release assessment ${assessment.id}:`, updateError);
        continue;
      }

      releasedCount++;

      // Get enrolled students
      const { data: enrollments } = await supabase
        .from("enrollments")
        .select("student_id, students!inner(profile_id, profiles!inner(full_name, email))")
        .eq("class_section_id", assessment.class_section_id);

      // Send notifications to parents
      for (const enrollment of enrollments || []) {
        const student: any = enrollment.students;
        const { error: notifError } = await supabase.from("notifications").insert({
          recipient_id: student?.profile_id,
          subject: "Grades Released",
          body: `Grades for ${assessment.name} have been released. Please check the parent portal.`,
          channel: "email",
          tenant_id: null, // System notification
        });

        if (!notifError) notificationsSent++;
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
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in scheduled grade release:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
