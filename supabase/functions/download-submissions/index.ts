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
  assignmentOrganizationId,
  hasOrganizationScopedArchiveAccess,
} from "./archive-authz.ts";
import {
  collectStableSubmissionArchiveInput,
  type SubmissionArchiveInput,
  SubmissionSnapshotChangedError,
  submissionStudentLabel,
} from "./submission-collect.ts";
import {
  archiveAttachmentName,
  ArchiveByteBudget,
  assertDeclaredArchiveSize,
  sanitizeArchiveSegment,
  SubmissionArchiveTooLargeError,
} from "./archive-layout.ts";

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

    // Get assignment details and its owning school. `lms_assignments` has no
    // organization_id; class_id points at `classes`, which owns that scope.
    // Courses/subjects are only tenant-scoped in the applied schema, so a
    // missing class leaves the organization unprovable and fails closed for an
    // organization-bound role below.
    // assignment_submissions.assignment_id FK-references lms_assignments
    // (see migration assignment_submissions_assignment_id_fkey), which is the
    // table that owns `created_by`, `title`, and `tenant_id`.
    const { data: assignment, error: assignmentError } = await supabase
      .from("lms_assignments")
      .select(
        "id, title, created_by, tenant_id, class_id, classes(organization_id, tenant_id)",
      )
      .eq("id", assignment_id)
      .eq("tenant_id", caller.tenantId)
      .maybeSingle();

    // supabase-js resolves SELECT failures as `{ error }`; treating that as a
    // missing assignment would conflate a database outage with an honest 404.
    if (assignmentError) {
      console.error("download-submissions: assignment lookup failed");
      return new Response(
        JSON.stringify({ error: "Unable to verify assignment access" }),
        {
          status: 503,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    if (!assignment || assignment.tenant_id !== caller.tenantId) {
      return new Response(JSON.stringify({ error: "Assignment not found" }), {
        status: 404,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }

    // The creator owns this exact assignment. Every other caller needs a
    // privileged role whose SAME user_roles row covers the assignment's school;
    // a school-A principal must never download school-B students' work merely
    // because both schools share a tenant.
    const isCreator = assignment.created_by === caller.userId;
    let hasPrivilegedScope = false;
    if (!isCreator) {
      const { data: userRoles, error: rolesError } = await supabase
        .from("user_roles")
        .select("role, organization_id")
        .eq("user_id", caller.userId)
        .eq("tenant_id", caller.tenantId);

      // A failed role SELECT is not "no roles". Return a retryable failure
      // instead of fabricating a definitive authorization answer.
      if (rolesError) {
        console.error("download-submissions: role lookup failed");
        return new Response(
          JSON.stringify({ error: "Unable to verify assignment access" }),
          {
            status: 503,
            headers: {
              ...corsHeaders(req.headers.get("origin")),
              "Content-Type": "application/json",
            },
          },
        );
      }

      const organizationId = assignmentOrganizationId(
        assignment,
        caller.tenantId,
      );
      hasPrivilegedScope = hasOrganizationScopedArchiveAccess(
        userRoles,
        organizationId,
      );
    }

    if (!isCreator && !hasPrivilegedScope) {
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
      archiveInput = await collectStableSubmissionArchiveInput(supabase, {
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
    const allFiles = [...archiveInput.filesBySubmission.values()].flat();
    assertDeclaredArchiveSize(allFiles);
    const byteBudget = new ArchiveByteBudget();
    const zip = new JSZip();
    const assignmentFolder = zip.folder(
      sanitizeArchiveSegment(assignment.title),
    );

    for (const submission of submissions) {
      const student = submission.student_id
        ? archiveInput.students.get(submission.student_id)
        : undefined;
      const { name: studentName, admissionNumber: admissionNo } =
        submissionStudentLabel(student);
      const folderName = sanitizeArchiveSegment(
        `${submission.id}_${studentName}_${admissionNo}`,
      );
      const studentFolder = assignmentFolder!.folder(folderName);

      // Add text content as a file if exists
      if (submission.submission_text) {
        byteBudget.reserve(
          new TextEncoder().encode(submission.submission_text).length,
        );
        studentFolder!.file("submission.txt", submission.submission_text);
      }

      // Add metadata file
      const metadata = {
        student_name: studentName,
        admission_number: admissionNo,
        status: submission.status,
        submitted_at: submission.submitted_at,
        // Canonical Nest submissions persist these URLs directly. They are
        // represented in the archive manifest but never fetched as arbitrary
        // external resources by this privileged Edge function.
        file_urls: Array.isArray(submission.file_urls)
          ? submission.file_urls.filter((url): url is string =>
            typeof url === "string"
          )
          : [],
      };
      const metadataJson = JSON.stringify(metadata, null, 2);
      byteBudget.reserve(new TextEncoder().encode(metadataJson).length);
      studentFolder!.file("_metadata.json", metadataJson);

      // Download and add actual files
      const files = archiveInput.filesBySubmission.get(submission.id) ?? [];
      for (const file of files) {
        if (file.file_path) {
          const download = await supabase
            .storage
            .from("uploads")
            .download(file.file_path);
          const fileData = requireSubmissionArchiveFile(download, file.id);
          byteBudget.reserve(fileData.size);
          const arrayBuffer = await fileData.arrayBuffer();
          studentFolder!.file(archiveAttachmentName(file), arrayBuffer);
        }
      }
    }

    // Generate ZIP
    const zipContent = await zip.generateAsync({ type: "arraybuffer" });
    const zipBase64 = base64Encode(new Uint8Array(zipContent));

    return new Response(
      JSON.stringify({
        filename: `${sanitizeArchiveSegment(assignment.title)}_submissions.zip`,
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
    const tooLarge = error instanceof SubmissionArchiveTooLargeError;
    const incompleteArchive = error instanceof SubmissionArchiveDownloadError;
    const changedArchive = error instanceof SubmissionSnapshotChangedError;
    return new Response(
      JSON.stringify({
        error: changedArchive
          ? "Submissions changed during archive generation; please retry"
          : tooLarge
          ? "Submission archive is too large; download a smaller assignment"
          : incompleteArchive
          ? "Failed to build complete submission archive"
          : "Internal server error",
      }),
      {
        status: changedArchive
          ? 503
          : tooLarge
          ? 413
          : incompleteArchive
          ? 502
          : 500,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  }
});
