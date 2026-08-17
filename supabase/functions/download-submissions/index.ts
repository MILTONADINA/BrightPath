// Deno Edge Function for downloading all submissions as ZIP
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { encode as base64Encode } from "https://deno.land/std@0.220.0/encoding/base64.ts";
import JSZip from "https://esm.sh/jszip@3.10.1";

import { corsHeaders } from "../_shared/cors.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import {
  requireSubmissionArchiveFile,
  SubmissionArchiveDownloadError,
} from "./archive-download.ts";
import {
  collectSubmissionArchiveInput,
  type SubmissionArchiveInput,
  submissionStudentLabel,
} from "./submission-collect.ts";

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    const caller = await resolveCallerTenant(req);
    if ("error" in caller) {
      return new Response(
        JSON.stringify({ error: caller.error }),
        {
          status: caller.status,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Privileged reads remain safe only because every query below is explicitly
    // scoped to the active caller identity resolved above.
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Parse request body
    const { assignment_id } = await req.json();

    if (!assignment_id) {
      return new Response(JSON.stringify({ error: "Missing assignment_id" }), {
        status: 400,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // Get assignment details
    // assignment_submissions.assignment_id FK-references lms_assignments
    // (see migration assignment_submissions_assignment_id_fkey), which is the
    // table that owns `created_by`, `title`, and `tenant_id`.
    const { data: assignment, error: assignmentError } = await supabase
      .from("lms_assignments")
      .select("id, title, created_by, tenant_id")
      .eq("id", assignment_id)
      .eq("tenant_id", caller.tenantId)
      .maybeSingle();

    if (
      assignmentError || !assignment ||
      assignment.tenant_id !== caller.tenantId
    ) {
      return new Response(JSON.stringify({ error: "Assignment not found" }), {
        status: 404,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // Check permission - must be creator or have admin role
    const { data: userRoles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", caller.userId)
      .eq("tenant_id", caller.tenantId);

    const isCreator = assignment.created_by === caller.userId;
    const isAdmin = userRoles?.some((r) =>
      ["admin", "school_admin", "hod", "principal"].includes(r.role)
    );

    if (!isCreator && !isAdmin) {
      return new Response(
        JSON.stringify({ error: "Not authorized to download submissions" }),
        {
          status: 403,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Get all submissions with files.
    // Tenant-scoped + fully paginated (see submission-collect.ts): the archive
    // must never contain a planted cross-tenant submission/file (F1161) and must
    // never report HTTP 200 for a set truncated at PostgREST's max_rows (F1162).
    let archiveInput: SubmissionArchiveInput;
    try {
      archiveInput = await collectSubmissionArchiveInput(supabase, {
        tenantId: caller.tenantId,
        assignmentId: assignment_id,
      });
    } catch (submissionsError) {
      console.error(
        "download-submissions: submission collection failed",
        submissionsError,
      );
      return new Response(
        JSON.stringify({ error: "Failed to fetch submissions" }),
        {
          status: 500,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }
    const submissions = archiveInput.submissions;

    if (submissions.length === 0) {
      return new Response(JSON.stringify({ error: "No submissions found" }), {
        status: 404,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // Create ZIP file
    const zip = new JSZip();
    const assignmentFolder = zip.folder(sanitizeFileName(assignment.title));

    for (const submission of submissions) {
      const student = submission.student_id
        ? archiveInput.students.get(submission.student_id)
        : undefined;
      const { name: studentName, admissionNumber: admissionNo } =
        submissionStudentLabel(student);
      const folderName = sanitizeFileName(`${studentName}_${admissionNo}`);
      const studentFolder = assignmentFolder!.folder(folderName);

      // Add text content as a file if exists
      if (submission.submission_text) {
        studentFolder!.file("submission.txt", submission.submission_text);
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
      const files = archiveInput.filesBySubmission.get(submission.id) ?? [];
      for (const file of files) {
        if (file.file_path) {
          const download = await supabase
            .storage
            .from("uploads")
            .download(file.file_path);
          const fileData = requireSubmissionArchiveFile(download, file.id);
          const arrayBuffer = await fileData.arrayBuffer();
          studentFolder!.file(file.file_name, arrayBuffer);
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
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("Error in download-submissions:", error);
    const incompleteArchive = error instanceof SubmissionArchiveDownloadError;
    return new Response(
      JSON.stringify({
        error: incompleteArchive
          ? "Failed to build complete submission archive"
          : "Internal server error",
      }),
      {
        status: incompleteArchive ? 502 : 500,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
});

function sanitizeFileName(name: string): string {
  return name
    .replace(/[<>:"/\\|?*]/g, "_")
    .replace(/\s+/g, "_")
    .substring(0, 50);
}
