import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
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
    console.log("Syncing attendance alerts...");

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get all students with their attendance records from the last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const { data: attendanceData, error: attendanceError } = await supabase
      .from("attendance_records")
      .select(`
        student_id,
        status,
        attendance_sessions!inner(date)
      `)
      .gte("attendance_sessions.date", thirtyDaysAgo.toISOString());

    if (attendanceError) {
      throw attendanceError;
    }

    // Group by student and calculate stats
    const studentStats = new Map<string, {
      total: number;
      present: number;
      absent: number;
      consecutiveAbsences: number;
    }>();

    // Process attendance records
    attendanceData?.forEach((record: any) => {
      if (!studentStats.has(record.student_id)) {
        studentStats.set(record.student_id, {
          total: 0,
          present: 0,
          absent: 0,
          consecutiveAbsences: 0,
        });
      }

      const stats = studentStats.get(record.student_id)!;
      stats.total++;
      
      if (record.status === "present") {
        stats.present++;
        stats.consecutiveAbsences = 0;
      } else if (record.status === "absent") {
        stats.absent++;
        stats.consecutiveAbsences++;
      }
    });

    // Create alerts for students at risk
    const alerts = [];
    
    for (const [studentId, stats] of studentStats) {
      const attendanceRate = (stats.present / stats.total) * 100;

      // Alert if attendance below 75%
      if (attendanceRate < 75) {
        const { data: student } = await supabase
          .from("students")
          .select(`
            admission_number,
            guardian_phone,
            guardian_email,
            profiles!inner(full_name)
          `)
          .eq("id", studentId)
          .single();

        if (student) {
          const profile: any = student.profiles;
          alerts.push({
            student_id: studentId,
            student_name: profile?.full_name || 'Unknown',
            alert_type: "low_attendance",
            severity: attendanceRate < 60 ? "high" : "medium",
            attendance_rate: attendanceRate.toFixed(2),
            consecutive_absences: stats.consecutiveAbsences,
            guardian_phone: student.guardian_phone,
            guardian_email: student.guardian_email,
          });

          // Create notification
          await supabase.from("notifications").insert({
            user_id: studentId,
            title: "Low Attendance Alert",
            message: `Attendance rate is ${attendanceRate.toFixed(2)}%. Please improve attendance.`,
            type: "attendance",
            priority: attendanceRate < 60 ? "high" : "normal",
          });
        }
      }

      // Alert for consecutive absences
      if (stats.consecutiveAbsences >= 3) {
        const { data: student } = await supabase
          .from("students")
          .select(`
            admission_number,
            guardian_phone,
            guardian_email,
            profiles!inner(full_name)
          `)
          .eq("id", studentId)
          .single();

        if (student) {
          const profile: any = student.profiles;
          alerts.push({
            student_id: studentId,
            student_name: profile?.full_name || 'Unknown',
            alert_type: "consecutive_absences",
            severity: "high",
            consecutive_absences: stats.consecutiveAbsences,
            guardian_phone: student.guardian_phone,
            guardian_email: student.guardian_email,
          });

          // Create notification
          await supabase.from("notifications").insert({
            user_id: studentId,
            title: "Consecutive Absences Alert",
            message: `Student has been absent for ${stats.consecutiveAbsences} consecutive days.`,
            type: "attendance",
            priority: "high",
          });
        }
      }
    }

    console.log(`Created ${alerts.length} attendance alerts`);

    return new Response(
      JSON.stringify({
        success: true,
        alertsCreated: alerts.length,
        alerts,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Error syncing attendance alerts:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});