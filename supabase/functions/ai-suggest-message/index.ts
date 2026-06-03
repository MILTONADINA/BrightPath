/**
 * AI Message Suggestion Edge Function
 * Generates message drafts based on context and recipient type
 */

import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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

interface RequestBody {
  context: string;
  recipientType: "parent" | "student" | "staff";
  messageType: "announcement" | "reminder" | "notification" | "feedback";
  tenantId: string;
}

// Template-based message generation (no external AI API required)
function generateMessage(
  context: string,
  recipientType: string,
  messageType: string
): { text: string; confidence: number } {
  const greetings = {
    parent: "Dear Parent/Guardian",
    student: "Dear Student",
    staff: "Dear Colleague",
  };

  const closings = {
    announcement: "Thank you for your attention.",
    reminder: "Thank you for your cooperation.",
    notification: "Best regards.",
    feedback: "We appreciate your continued support.",
  };

  const greeting =
    greetings[recipientType as keyof typeof greetings] || "Dear Recipient";
  const closing =
    closings[messageType as keyof typeof closings] || "Best regards.";

  // Build contextual message based on type
  let body = "";

  switch (messageType) {
    case "announcement":
      body = `We are pleased to inform you about the following:\n\n${context}\n\nPlease take note of this important announcement and reach out if you have any questions.`;
      break;
    case "reminder":
      body = `This is a friendly reminder regarding:\n\n${context}\n\nPlease ensure you take the necessary action at your earliest convenience.`;
      break;
    case "notification":
      body = `Please be informed:\n\n${context}`;
      break;
    case "feedback":
      body = `We would like to share the following feedback:\n\n${context}\n\nWe value your engagement and look forward to continued success.`;
      break;
    default:
      body = context;
  }

  const fullMessage = `${greeting},\n\n${body}\n\n${closing}\n\nSchool Administration`;

  return {
    text: fullMessage,
    confidence: 0.9,
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req.headers.get("origin")) });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: req.headers.get("Authorization")! },
        },
      }
    );

    // Verify authentication
    const {
      data: { user },
      error: authError,
    } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      });
    }

    const body: RequestBody = await req.json();
    const { context, recipientType, messageType, tenantId } = body;

    if (!context || !recipientType || !messageType) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Check AI settings for tenant
    const { data: aiSettings } = await supabaseClient
      .from("ai_settings")
      .select("templates_enabled")
      .eq("tenant_id", tenantId)
      .maybeSingle();

    if (aiSettings && !aiSettings.templates_enabled) {
      return new Response(
        JSON.stringify({
          error: "AI templates are disabled for this institution",
        }),
        {
          status: 403,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Generate message using template-based approach
    const result = generateMessage(context, recipientType, messageType);

    // Track usage (increment counter)
    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const periodEnd = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
      23,
      59,
      59
    );

    await supabaseClient.from("usage_counters").upsert(
      {
        tenant_id: tenantId,
        counter_key: "ai_messages",
        period_start: periodStart.toISOString(),
        period_end: periodEnd.toISOString(),
        count_value: 1,
      },
      {
        onConflict: "tenant_id,counter_key,period_start",
      }
    );

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("AI suggest message error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
    });
  }
});
