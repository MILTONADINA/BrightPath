/**
 * AI Homework Generator Edge Function
 * Generates homework assignments based on subject, topic, and difficulty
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
  subject: string;
  topic: string;
  gradeLevel: string;
  difficulty: "easy" | "medium" | "hard";
  questionCount?: number;
  tenantId: string;
}

// Template-based homework generation
function generateHomework(
  subject: string,
  topic: string,
  gradeLevel: string,
  difficulty: string,
  questionCount: number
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
    const questionType =
      i % 3 === 0 ? "essay" : i % 2 === 0 ? "short_answer" : "multiple_choice";

    let question = "";
    let options: string[] | undefined;
    let correctAnswer: string | undefined;

    switch (subject.toLowerCase()) {
      case "mathematics":
        if (questionType === "multiple_choice") {
          question = `What is the result of applying ${topic} to the given problem ${i}?`;
          options = ["Option A", "Option B", "Option C", "Option D"];
          correctAnswer = "Option A";
        } else if (questionType === "short_answer") {
          question = `Solve the following ${topic} problem and show your working:`;
        } else {
          question = `Explain how ${topic} is applied in real-world scenarios. Provide at least two examples.`;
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
          question = `Discuss the importance of ${topic} in modern science. Include relevant examples.`;
        }
        break;

      case "english":
        if (questionType === "multiple_choice") {
          question = `Which literary device is demonstrated in the following passage about ${topic}?`;
          options = ["Metaphor", "Simile", "Alliteration", "Personification"];
          correctAnswer = "Metaphor";
        } else if (questionType === "short_answer") {
          question = `Write a paragraph using ${topic} correctly.`;
        } else {
          question = `Compose a short essay on ${topic}. Use proper grammar and structure.`;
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
    instructions: `Complete all ${questionCount} questions. This assignment covers ${topic} at ${difficulty} difficulty level. Show your work where applicable. Total marks: ${totalPoints}`,
    questions,
    totalPoints,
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
    const {
      subject,
      topic,
      gradeLevel,
      difficulty,
      questionCount = 5,
      tenantId,
    } = body;

    if (!subject || !topic || !gradeLevel || !difficulty) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
        }
      );
    }

    // Generate homework
    const result = generateHomework(
      subject,
      topic,
      gradeLevel,
      difficulty,
      questionCount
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
      59
    );

    await supabaseClient.from("usage_counters").upsert(
      {
        tenant_id: tenantId,
        counter_key: "ai_homework",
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
    console.error("AI generate homework error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders(req.headers.get("origin")), "Content-Type": "application/json" },
    });
  }
});
