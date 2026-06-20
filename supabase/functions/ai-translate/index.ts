/**
 * AI Translation Edge Function
 * Translates text between English, French, and Swahili
 */

import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";

interface RequestBody {
  text: string;
  from: "en" | "fr" | "sw";
  to: "en" | "fr" | "sw";
}

// Basic phrase translations (for demo - real implementation would use translation API)
const COMMON_PHRASES: Record<string, Record<string, string>> = {
  // English to French
  Hello: { fr: "Bonjour", sw: "Jambo" },
  "Thank you": { fr: "Merci", sw: "Asante" },
  Please: { fr: "S'il vous plaît", sw: "Tafadhali" },
  "Good morning": { fr: "Bonjour", sw: "Habari ya asubuhi" },
  "Good afternoon": { fr: "Bon après-midi", sw: "Habari ya mchana" },
  "Good evening": { fr: "Bonsoir", sw: "Habari ya jioni" },
  Goodbye: { fr: "Au revoir", sw: "Kwaheri" },
  Welcome: { fr: "Bienvenue", sw: "Karibu" },
  "How are you?": { fr: "Comment allez-vous?", sw: "Habari yako?" },
  "I am fine": { fr: "Je vais bien", sw: "Niko sawa" },
  Parent: { fr: "Parent", sw: "Mzazi" },
  Student: { fr: "Étudiant", sw: "Mwanafunzi" },
  Teacher: { fr: "Professeur", sw: "Mwalimu" },
  School: { fr: "École", sw: "Shule" },
  Class: { fr: "Classe", sw: "Darasa" },
  Homework: { fr: "Devoirs", sw: "Kazi ya nyumbani" },
  Exam: { fr: "Examen", sw: "Mtihani" },
  Grade: { fr: "Note", sw: "Daraja" },
  Attendance: { fr: "Présence", sw: "Mahudhurio" },
  Fee: { fr: "Frais", sw: "Ada" },
  Payment: { fr: "Paiement", sw: "Malipo" },
  Due: { fr: "Dû", sw: "Inayostahili" },
  Reminder: { fr: "Rappel", sw: "Kumbusho" },
  Notice: { fr: "Avis", sw: "Notisi" },
  Important: { fr: "Important", sw: "Muhimu" },
  Urgent: { fr: "Urgent", sw: "Haraka" },
};

// Build reverse mappings
const buildReverseMappings = () => {
  const frToEn: Record<string, string> = {};
  const swToEn: Record<string, string> = {};

  for (const [en, translations] of Object.entries(COMMON_PHRASES)) {
    if (translations.fr) frToEn[translations.fr.toLowerCase()] = en;
    if (translations.sw) swToEn[translations.sw.toLowerCase()] = en;
  }

  return { frToEn, swToEn };
};

function translateText(text: string, from: string, to: string): string {
  if (from === to) return text;

  const { frToEn, swToEn } = buildReverseMappings();

  // For simple phrases, use dictionary
  const lowerText = text.toLowerCase().trim();

  // Direct translation from en
  if (from === "en" && COMMON_PHRASES[text]) {
    return COMMON_PHRASES[text][to] || text;
  }

  // Reverse translation to en
  if (to === "en") {
    if (from === "fr" && frToEn[lowerText]) return frToEn[lowerText];
    if (from === "sw" && swToEn[lowerText]) return swToEn[lowerText];
  }

  // For fr to sw or sw to fr, go through en
  if (from === "fr" && frToEn[lowerText]) {
    const en = frToEn[lowerText];
    return COMMON_PHRASES[en]?.[to] || text;
  }

  if (from === "sw" && swToEn[lowerText]) {
    const en = swToEn[lowerText];
    return COMMON_PHRASES[en]?.[to] || text;
  }

  // For longer text, do word-by-word translation (basic approach)
  const words = text.split(/\s+/);
  const translatedWords = words.map((word) => {
    const cleanWord = word.replace(/[.,!?;:]/g, "");
    const punctuation = word.replace(cleanWord, "");

    if (from === "en" && COMMON_PHRASES[cleanWord]) {
      return (COMMON_PHRASES[cleanWord][to] || cleanWord) + punctuation;
    }

    return word;
  });

  return translatedWords.join(" ");
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders(req.headers.get("origin")),
    });
  }

  try {
    // SECURITY: derive the tenant from the verified JWT — never from the body.
    // Trusting a body tenantId diverges from the resolveCallerTenant control
    // point and would let the per-tenant usage counter be keyed off an
    // attacker-chosen tenant id.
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
    const { text, from, to } = body;

    if (!text || !from || !to) {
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

    // Translate
    const translatedText = translateText(text, from, to);

    // Track usage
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
      p_counter_key: "ai_translations",
      p_period_start: periodStart.toISOString(),
      p_period_end: periodEnd.toISOString(),
      p_increment: 1,
    });

    return new Response(
      JSON.stringify({
        translatedText,
        from,
        to,
      }),
      {
        headers: {
          ...corsHeaders(req.headers.get("origin")),
          "Content-Type": "application/json",
        },
      },
    );
  } catch (error) {
    console.error("AI translate error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
  }
});
