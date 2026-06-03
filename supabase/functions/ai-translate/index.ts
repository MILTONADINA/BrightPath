/**
 * AI Translation Edge Function
 * Translates text between English, French, and Swahili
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
  text: string;
  from: "en" | "fr" | "sw";
  to: "en" | "fr" | "sw";
  tenantId: string;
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
    const { text, from, to, tenantId } = body;

    if (!text || !from || !to) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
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
      59
    );

    await supabaseClient.from("usage_counters").upsert(
      {
        tenant_id: tenantId,
        counter_key: "ai_translations",
        period_start: periodStart.toISOString(),
        period_end: periodEnd.toISOString(),
        count_value: 1,
      },
      {
        onConflict: "tenant_id,counter_key,period_start",
      }
    );

    return new Response(
      JSON.stringify({
        translatedText,
        from,
        to,
      }),
      {
        headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("AI translate error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
    });
  }
});
