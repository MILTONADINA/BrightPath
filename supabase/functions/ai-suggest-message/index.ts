/**
 * AI Message Suggestion Edge Function
 *
 * DEPRECATED for the portal's "AI Suggest Message" feature. This function is a
 * TEMPLATE-based (non-AI) draft generator and must not be presented to users as
 * a real AI suggestion. The portal now calls the real Anthropic-backed backend
 * endpoint `POST /api/v1/ai/suggest-message` (see backend/src/ai/ai.service.ts),
 * which returns genuine model output and honest 503 AI_NOT_CONFIGURED / 429
 * responses. This file is retained only as a non-AI fallback and to keep the
 * R6-AI tenant-scope security regression battery
 * (supabase/functions/_shared/ai-fns-tenant-scope_test.ts) intact alongside its
 * ai-generate-homework / ai-translate siblings. Do NOT re-wire any client UI to
 * this template path as if it were AI.
 */

import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";

interface RequestBody {
  context: string;
  recipientType: "parent" | "student" | "staff";
  messageType: "announcement" | "reminder" | "notification" | "feedback";
}

// Template-based message generation (no external AI API required)
function generateMessage(
  context: string,
  recipientType: string,
  messageType: string,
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

  const greeting = greetings[recipientType as keyof typeof greetings] ||
    "Dear Recipient";
  const closing = closings[messageType as keyof typeof closings] ||
    "Best regards.";

  // Build contextual message based on type
  let body = "";

  switch (messageType) {
    case "announcement":
      body =
        `We are pleased to inform you about the following:\n\n${context}\n\nPlease take note of this important announcement and reach out if you have any questions.`;
      break;
    case "reminder":
      body =
        `This is a friendly reminder regarding:\n\n${context}\n\nPlease ensure you take the necessary action at your earliest convenience.`;
      break;
    case "notification":
      body = `Please be informed:\n\n${context}`;
      break;
    case "feedback":
      body =
        `We would like to share the following feedback:\n\n${context}\n\nWe value your engagement and look forward to continued success.`;
      break;
    default:
      body = context;
  }

  const fullMessage =
    `${greeting},\n\n${body}\n\n${closing}\n\nSchool Administration`;

  return {
    text: fullMessage,
    confidence: 0.9,
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    // SECURITY: derive the tenant from the verified JWT — never from the body.
    // Trusting a body tenantId lets a caller whose own tenant has AI disabled
    // pass a non-own/garbage id so the RLS-scoped ai_settings lookup matches no
    // row and the per-tenant 'AI disabled' gate is silently bypassed.
    const caller = await resolveCallerTenant(req);
    if ("error" in caller) {
      return new Response(JSON.stringify({ error: caller.error }), {
        status: caller.status,
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      });
    }
    const tenantId = caller.tenantId;

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const body: RequestBody = await req.json();
    const { context, recipientType, messageType } = body;

    if (!context || !recipientType || !messageType) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Check AI settings for tenant. The portal's "Templates & Writing Aids"
    // toggle persists `templates_enabled` nested in the JSONB `settings` column
    // of the ai_settings row keyed by feature_key='detailed' (see
    // backend SettingsAiService.updateAISettingsDetailed → PATCH
    // /settings/ai/detailed). A flat `templates_enabled` COLUMN does not exist
    // on ai_settings, and the feature_key filter is required because a tenant
    // can hold several ai_settings rows (one per feature_key) — without it
    // maybeSingle() would error on multiple matches. Fail closed on any lookup
    // error so a future schema/store divergence cannot silently re-disable this
    // gate. Default to ENABLED when the row/flag is absent, mirroring the
    // backend store's `?? true`.
    const { data: aiRow, error: aiErr } = await supabaseClient
      .from("ai_settings")
      .select("settings")
      .eq("tenant_id", tenantId)
      .eq("feature_key", "detailed")
      .maybeSingle();

    if (aiErr) {
      console.error("ai_settings lookup failed:", aiErr);
      return new Response(
        JSON.stringify({ error: "Internal server error" }),
        {
          status: 500,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    const templatesEnabled =
      (aiRow?.settings as Record<string, unknown> | null)?.templates_enabled;
    if (aiRow && templatesEnabled === false) {
      return new Response(
        JSON.stringify({
          error: "AI templates are disabled for this institution",
        }),
        {
          status: 403,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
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
      59,
    );

    // Atomic increment — a plain upsert with a literal count_value clobbers the
    // running total back to 1 on every call, silently defeating per-tenant AI
    // quota/billing metering. The RPC does count_value = count_value + 1 in a
    // single ON CONFLICT statement (see
    // supabase/migrations/20260620090000_increment_usage_counter.sql).
    await supabaseClient.rpc("increment_usage_counter", {
      p_tenant_id: tenantId,
      p_counter_key: "ai_messages",
      p_period_start: periodStart.toISOString(),
      p_period_end: periodEnd.toISOString(),
      p_increment: 1,
    });

    return new Response(JSON.stringify(result), {
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("AI suggest message error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
  }
});
