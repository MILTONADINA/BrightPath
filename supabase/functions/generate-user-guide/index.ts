// Edge Function: Generate User Guide
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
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

    return new Response(JSON.stringify({ success: true, guide, role }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Guide generation error:", error);
    return new Response(JSON.stringify({ error: "Failed to generate guide" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
