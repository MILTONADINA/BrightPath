// Deno Edge Function for downloading all submissions as ZIP
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { encode as base64Encode } from "https://deno.land/std@0.220.0/encoding/base64.ts";
import JSZip from "https://esm.sh/jszip@3.10.1";

const ALLOWED_ORIGINS = [
  "https://app.brightpath.school",
  "https://brightpath.school",
  "http://localhost:8080",
  "http://localhost:3000",
];

const corsHeaders = (origin?: string | null) => {
  const allowed =
    origin && ALLOWED_ORIGINS.some((o) => origin.startsWith(o))
      ? origin
      : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-idempotency-key",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS, PUT, DELETE, PATCH",
  };
};

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    // Get authorization header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        {
          status: 401,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Create Supabase client with user's token
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // Parse request body
    const { assignment_id } = await req.json();

    if (!assignment_id) {
      return new Response(JSON.stringify({ error: "Missing assignment_id" }), {
        status: 400,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Verify user has access to this assignment (is the creator or admin)
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Get assignment details
    const { data: assignment, error: assignmentError } = await supabase
      .from("assignments")
      .select("id, title, created_by, tenant_id")
      .eq("id", assignment_id)
      .single();

    if (assignmentError || !assignment) {
      return new Response(JSON.stringify({ error: "Assignment not found" }), {
        status: 404,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Check permission - must be creator or have admin role
    const { data: userRoles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("tenant_id", assignment.tenant_id);

    const isCreator = assignment.created_by === user.id;
    const isAdmin = userRoles?.some((r) =>
      ["admin", "school_admin", "hod", "principal"].includes(r.role)
    );

    if (!isCreator && !isAdmin) {
      return new Response(
        JSON.stringify({ error: "Not authorized to download submissions" }),
        {
          status: 403,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Get all submissions with files
    const { data: submissions, error: submissionsError } = await supabase
      .from("assignment_submissions")
      .select(
        `
        id,
        status,
        text_content,
        submitted_at,
        student:students(
          admission_number,
          profile:profiles(full_name)
        ),
        files:submission_files(
          id,
          file_name,
          storage_path
        )
      `
      )
      .eq("assignment_id", assignment_id)
      .in("status", ["submitted", "late", "graded", "returned"]);

    if (submissionsError) {
      return new Response(
        JSON.stringify({ error: "Failed to fetch submissions" }),
        {
          status: 500,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    if (!submissions || submissions.length === 0) {
      return new Response(JSON.stringify({ error: "No submissions found" }), {
        status: 404,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    // Create ZIP file
    const zip = new JSZip();
    const assignmentFolder = zip.folder(sanitizeFileName(assignment.title));

    interface SubmissionStudent {
      profile?: { full_name?: string } | null;
      admission_number?: string;
    }
    interface SubmissionFile {
      id: string;
      file_name: string;
      storage_path: string;
    }

    for (const submission of submissions) {
      const student = submission.student as SubmissionStudent | null;
      const studentName = student?.profile?.full_name || "Unknown";
      const admissionNo = student?.admission_number || "N/A";
      const folderName = sanitizeFileName(`${studentName}_${admissionNo}`);
      const studentFolder = assignmentFolder!.folder(folderName);

      // Add text content as a file if exists
      if (submission.text_content) {
        studentFolder!.file("submission.txt", submission.text_content);
      }

      // Add metadata file
      const metadata = {
        student_name: studentName,
        admission_number: admissionNo,
        status: submission.status,
        submitted_at: submission.submitted_at,
      };
      studentFolder!.file("_metadata.json", JSON.stringify(metadata, null, 2));

      // Download and add actual files
      const files = (submission.files as SubmissionFile[] | null) || [];
      for (const file of files) {
        if (file.storage_path) {
          const { data: fileData, error: downloadError } =
            await supabase.storage
              .from("submissions")
              .download(file.storage_path);

          if (!downloadError && fileData) {
            const arrayBuffer = await fileData.arrayBuffer();
            studentFolder!.file(file.file_name, arrayBuffer);
          }
        }
      }
    }

    // Generate ZIP
    const zipContent = await zip.generateAsync({ type: "arraybuffer" });
    const zipBase64 = base64Encode(new Uint8Array(zipContent));

    return new Response(
      JSON.stringify({
        filename: `${sanitizeFileName(assignment.title)}_submissions.zip`,
        content: zipBase64,
        content_type: "application/zip",
        encoding: "base64",
      }),
      {
        status: 200,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Error in download-submissions:", error);
    return new Response(
      JSON.stringify({
        error: "Internal server error",
        details: error.message,
      }),
      {
        status: 500,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  }
});

function sanitizeFileName(name: string): string {
  return name
    .replace(/[<>:"/\\|?*]/g, "_")
    .replace(/\s+/g, "_")
    .substring(0, 50);
}
