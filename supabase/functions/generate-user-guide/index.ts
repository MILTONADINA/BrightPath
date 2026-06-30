// Edge Function: Generate User Guide
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";

import { corsHeaders } from "../_shared/cors.ts";
import { buildPdf } from "./pdf.ts";

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const { role = "teacher" } = await req.json().catch(() => ({}));

    const guides: Record<string, string> = {
      teacher: `
# Teacher User Guide

## Getting Started
1. Log in with your school credentials
2. Access your dashboard to see your classes

## Managing Classes
- View your assigned classes and students
- Take attendance daily
- Record grades and assessments

## Communication
- Message parents directly
- Send announcements to classes

## Tips
- Update grades regularly
- Check messages daily
      `,
      parent: `
# Parent User Guide

## Getting Started
1. Log in with your parent credentials
2. View your children's profiles

## Features
- Check grades and progress
- View attendance records
- Message teachers
- Pay school fees

## Communication
- Contact teachers through messaging
- Receive school announcements
      `,
      admin: `
# Administrator User Guide

## System Setup
- Configure school settings
- Manage user accounts
- Set up payment methods

## Daily Operations
- Monitor system health
- Review reports
- Manage staff and students

## Advanced
- Configure integrations
- Manage data imports
      `,
    };

    const guide = guides[role] || guides.teacher;

    // Render the guide to real PDF bytes. The caller downloads this directly as
    // a .pdf, so returning a JSON envelope produced a corrupt "[object Object]"
    // file. supabase-js dispatches on Content-Type and yields a Blob for
    // application/pdf, which the client wraps unchanged.
    const pdfBytes = buildPdf(guide.trim());

    return new Response(pdfBytes, {
      status: 200,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="BrightPath_User_Guide_${role}.pdf"`,
      },
    });
  } catch (error) {
    console.error("Guide generation error:", error);
    return new Response(JSON.stringify({ error: "Failed to generate guide" }), {
      status: 500,
      headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
    });
  }
});
