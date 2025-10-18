import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Input validation schema
const requestSchema = z.object({
  senderId: z.string().uuid(),
  senderRole: z.string().min(1).max(50),
  recipientIds: z.array(z.string().uuid()).min(1).max(1000),
  messageType: z.enum(["direct", "bulk", "announcement"]),
  scopeType: z.enum(["individual", "class", "department", "school", "grade_level"]).optional(),
  scopeId: z.string().uuid().optional(),
});

interface ValidateMessageRequest {
  senderId: string;
  senderRole: string;
  recipientIds: string[];
  messageType: "direct" | "bulk" | "announcement";
  scopeType?: "individual" | "class" | "department" | "school" | "grade_level";
  scopeId?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const body = await req.json();
    
    // Validate input
    const validation = requestSchema.safeParse(body);
    if (!validation.success) {
      return new Response(
        JSON.stringify({
          allowed: false,
          reason: "Invalid request format",
          errors: validation.error.errors,
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const {
      senderId,
      senderRole,
      recipientIds,
      messageType,
      scopeType,
      scopeId,
    } = validation.data;

    console.log("Validating message:", {
      senderId,
      senderRole,
      recipientCount: recipientIds.length,
      messageType,
    });

    // Get sender's profile and school
    const { data: senderProfile, error: senderError } = await supabase
      .from("profiles")
      .select("tenant_id, school_id")
      .eq("id", senderId)
      .single();

    if (senderError || !senderProfile) {
      throw new Error("Sender not found");
    }

    // Get sender's role level
    const { data: senderRoleLevel } = await supabase.rpc(
      "get_user_role_level",
      {
        _user_id: senderId,
        _school_id: senderProfile.school_id,
      }
    );

    // Role-based validation rules
    const validationRules = {
      teacher: {
        canSendBulk: true,
        allowedRecipientRoles: ["student", "parent"],
        mustBeOwnStudents: true,
        maxRecipients: 100,
      },
      hod: {
        canSendBulk: true,
        allowedRecipientRoles: ["teacher", "student", "parent"],
        scopeRequired: "department",
        maxRecipients: 200,
      },
      principal: {
        canSendBulk: true,
        allowedRecipientRoles: ["teacher", "student", "parent", "admin"],
        scopeRequired: null,
        maxRecipients: 1000,
      },
      admin: {
        canSendBulk: true,
        allowedRecipientRoles: ["teacher", "student", "parent", "principal"],
        scopeRequired: null,
        maxRecipients: 1000,
      },
      parent: {
        canSendBulk: false,
        allowedRecipientRoles: ["teacher", "principal"],
        mustBeOwnTeachers: true,
        maxRecipients: 5,
      },
      finance: {
        canSendBulk: true,
        allowedRecipientRoles: ["parent", "student"],
        scopeRequired: "finance_related",
        maxRecipients: 500,
      },
    };

    const rules = validationRules[senderRole as keyof typeof validationRules];

    if (!rules) {
      return new Response(
        JSON.stringify({
          allowed: false,
          reason: "Invalid sender role",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Check bulk messaging permission
    if (messageType === "bulk" && !rules.canSendBulk) {
      return new Response(
        JSON.stringify({
          allowed: false,
          reason: `${senderRole} users cannot send bulk messages`,
        }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Check recipient count
    if (recipientIds.length > rules.maxRecipients) {
      return new Response(
        JSON.stringify({
          allowed: false,
          reason: `Maximum ${rules.maxRecipients} recipients allowed for ${senderRole}`,
        }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    // Validate recipients are within sender's scope
    if (senderRole === "teacher" && "mustBeOwnStudents" in rules && rules.mustBeOwnStudents) {
      // Check if all recipients are students in teacher's classes
      const { data: teacherClasses } = await supabase
        .from("assessments")
        .select("class_section_id")
        .eq("created_by", senderId);

      const classSectionIds =
        teacherClasses?.map((c) => c.class_section_id) || [];

      // Get student IDs in those classes
      const { data: enrollments } = await supabase
        .from("enrollments")
        .select("student_id, students!inner(profile_id)")
        .in("class_section_id", classSectionIds);

      const allowedRecipientIds = new Set(
        enrollments?.map((e: any) => e.students.profile_id) || []
      );

      // Also allow parents of these students
      const { data: students } = await supabase
        .from("students")
        .select("id")
        .in(
          "profile_id",
          Array.from(allowedRecipientIds)
        );

      const studentIds = students?.map((s) => s.id) || [];

      const { data: parents } = await supabase
        .from("profiles")
        .select("id")
        .in("id", recipientIds)
        .not("id", "in", `(${Array.from(allowedRecipientIds).join(",")})`);

      const invalidRecipients = recipientIds.filter(
        (id) => !allowedRecipientIds.has(id) && !parents?.some((p) => p.id === id)
      );

      if (invalidRecipients.length > 0) {
        return new Response(
          JSON.stringify({
            allowed: false,
            reason: "Some recipients are not in your assigned classes",
            invalidRecipients,
          }),
          {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
    }

    // Validate HOD department scope
    if (senderRole === "hod" && scopeType === "department") {
      const { data: hodDept } = await supabase
        .from("user_roles")
        .select("department_id")
        .eq("user_id", senderId)
        .eq("is_hod", true)
        .single();

      if (!hodDept || hodDept.department_id !== scopeId) {
        return new Response(
          JSON.stringify({
            allowed: false,
            reason: "You can only message within your department",
          }),
          {
            status: 403,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          }
        );
      }
    }

    // All validations passed
    return new Response(
      JSON.stringify({
        allowed: true,
        validatedRecipients: recipientIds,
        messageType,
        scopeType,
        scopeId,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    console.error("Validation error:", error);
    return new Response(
      JSON.stringify({
        allowed: false,
        reason: error.message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
