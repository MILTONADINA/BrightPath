/**
 * AI Homework Generator Edge Function
 * Generates homework assignments based on subject, topic, and difficulty
 */

import { serve } from "https://deno.land/std@0.220.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

import { corsHeaders } from "../_shared/cors.ts";
import { resolveCallerTenant } from "../_shared/supabase-client.ts";
import { isValidQuestionCount } from "./question-count.ts";

interface RequestBody {
  subject: string;
  topic: string;
  gradeLevel: string;
  difficulty: "easy" | "medium" | "hard";
  questionCount?: number;
}

// Template-based homework generation
function generateHomework(
  subject: string,
  topic: string,
  gradeLevel: string,
  difficulty: string,
  questionCount: number,
) {
  const difficultyPoints = {
    easy: 2,
    medium: 5,
    hard: 10,
  };

  const pointsPerQuestion =
    difficultyPoints[difficulty as keyof typeof difficultyPoints] || 5;

  // Generate questions based on subject
  const questions = [];

  for (let i = 1; i <= questionCount; i++) {
    const questionType = i % 3 === 0
      ? "essay"
      : i % 2 === 0
      ? "short_answer"
      : "multiple_choice";

    let question = "";
    let options: string[] | undefined;
    let correctAnswer: string | undefined;

    switch (subject.toLowerCase()) {
      case "mathematics":
        if (questionType === "multiple_choice") {
          question =
            `What is the result of applying ${topic} to the given problem ${i}?`;
          options = ["Option A", "Option B", "Option C", "Option D"];
          correctAnswer = "Option A";
        } else if (questionType === "short_answer") {
          question =
            `Solve the following ${topic} problem and show your working:`;
        } else {
          question =
            `Explain how ${topic} is applied in real-world scenarios. Provide at least two examples.`;
        }
        break;

      case "science":
        if (questionType === "multiple_choice") {
          question = `Which of the following best describes ${topic}?`;
          options = [
            "Definition A",
            "Definition B",
            "Definition C",
            "None of the above",
          ];
          correctAnswer = "Definition A";
        } else if (questionType === "short_answer") {
          question = `Define ${topic} and list three key characteristics.`;
        } else {
          question =
            `Discuss the importance of ${topic} in modern science. Include relevant examples.`;
        }
        break;

      case "english":
        if (questionType === "multiple_choice") {
          question =
            `Which literary device is demonstrated in the following passage about ${topic}?`;
          options = ["Metaphor", "Simile", "Alliteration", "Personification"];
          correctAnswer = "Metaphor";
        } else if (questionType === "short_answer") {
          question = `Write a paragraph using ${topic} correctly.`;
        } else {
          question =
            `Compose a short essay on ${topic}. Use proper grammar and structure.`;
        }
        break;

      default:
        question = `Question ${i} about ${topic} in ${subject}:`;
        if (questionType === "multiple_choice") {
          options = ["Option A", "Option B", "Option C", "Option D"];
        }
    }

    questions.push({
      question,
      type: questionType,
      points: pointsPerQuestion,
      ...(options && { options }),
      ...(correctAnswer && { correctAnswer }),
    });
  }

  const totalPoints = questions.reduce((sum, q) => sum + q.points, 0);

  return {
    title: `${subject} - ${topic} (${gradeLevel})`,
    instructions:
      `Complete all ${questionCount} questions. This assignment covers ${topic} at ${difficulty} difficulty level. Show your work where applicable. Total marks: ${totalPoints}`,
    questions,
    totalPoints,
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
    const {
      subject,
      topic,
      gradeLevel,
      difficulty,
      questionCount = 5,
    } = body;

    if (!subject || !topic || !gradeLevel || !difficulty) {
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

    // Bound questionCount to a sane integer range — an attacker-supplied
    // {questionCount: 1e8} would otherwise build a multi-million-element array
    // and a giant response, exhausting the edge function's memory/CPU. Mirrors
    // the backend @Min(1)/@Max(50) DTO convention for quantity fields.
    if (!isValidQuestionCount(questionCount)) {
      return new Response(
        JSON.stringify({
          error: "questionCount must be an integer between 1 and 50",
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders(req.headers.get("origin")),
            "Content-Type": "application/json",
          },
        },
      );
    }

    // Generate homework
    const result = generateHomework(
      subject,
      topic,
      gradeLevel,
      difficulty,
      Number(questionCount),
    );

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
    // supabase/migrations/20260620090000_increment_usage_counter.sql and the
    // canonical backend path entitlements-quota.service.ts incrementUsage).
    await supabaseClient.rpc("increment_usage_counter", {
      p_tenant_id: tenantId,
      p_counter_key: "ai_homework",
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
    console.error("AI generate homework error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: {
        ...corsHeaders(req.headers.get("origin")),
        "Content-Type": "application/json",
      },
    });
  }
});
