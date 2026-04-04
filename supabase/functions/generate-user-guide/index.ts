// Edge Function: Generate User Guide
import { serve } from "https://deno.land/std@0.220.0/http/server.ts";

const ALLOWED_ORIGINS = [
  "https://bright-path-ten.vercel.app",
  "https://marketing-plum-sigma.vercel.app",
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

    return new Response(JSON.stringify({ success: true, guide, role }), {
      status: 200,
      headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Guide generation error:", error);
    return new Response(JSON.stringify({ error: "Failed to generate guide" }), {
      status: 500,
      headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
    });
  }
});
