/**
 * AI Hooks
 * Hooks for AI-powered features: message drafts, homework generation, translation
 */

import { useMutation, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { useQuotaCheck, QUOTA_KEYS } from "./useQuotaCheck";

// Types
interface AISuggestionResponse {
  text: string;
  confidence?: number;
}

interface AIHomeworkInput {
  subject: string;
  topic: string;
  gradeLevel: string;
  difficulty: "easy" | "medium" | "hard";
  questionCount?: number;
}

interface AIHomeworkResponse {
  title: string;
  instructions: string;
  questions: Array<{
    question: string;
    type: "multiple_choice" | "short_answer" | "essay";
    points: number;
    options?: string[];
    correctAnswer?: string;
  }>;
  totalPoints: number;
}

interface AITranslationInput {
  text: string;
  from: "en" | "fr" | "sw";
  to: "en" | "fr" | "sw";
}

interface AITranslationResponse {
  translatedText: string;
  from: string;
  to: string;
}

/**
 * Hook for AI settings
 */
export function useAISettings() {
  const { profile } = useAuth();

  const { data: settings, isLoading } = useQuery({
    queryKey: ["ai-settings", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data, error } = await supabase
        .from("ai_settings")
        .select("*")
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (error && error.code !== "PGRST116") {
        throw error;
      }

      return data;
    },
    enabled: !!profile?.tenant_id,
  });

  return {
    settings,
    isLoading,
    isAIEnabled: settings?.templates_enabled ?? false,
  };
}

/**
 * Hook for AI message draft suggestions
 * Uses Edge Function for processing
 */
export function useAIMessageDraft() {
  const { profile } = useAuth();
  const { checkQuota } = useQuotaCheck();

  const suggestMessageMutation = useMutation({
    mutationFn: async ({
      context,
      recipientType,
      messageType,
    }: {
      context: string;
      recipientType: "parent" | "student" | "staff";
      messageType: "announcement" | "reminder" | "notification" | "feedback";
    }): Promise<AISuggestionResponse> => {
      // Check AI quota
      const quotaStatus = await checkQuota("ai_messages", 1, {
        showToast: true,
        customMessage:
          "You've reached your AI message limit. Upgrade for more.",
      });

      if (!quotaStatus.allowed) {
        throw new Error("AI message quota exceeded");
      }

      // Call Edge Function
      const { data, error } = await supabase.functions.invoke(
        "ai-suggest-message",
        {
          body: {
            context,
            recipientType,
            messageType,
            tenantId: profile?.tenant_id,
          },
        }
      );

      if (error) throw error;
      return data as AISuggestionResponse;
    },
    onError: (error: Error) => {
      if (!error.message.includes("quota")) {
        toast.error(`Failed to generate suggestion: ${error.message}`);
      }
    },
  });

  return {
    suggestMessage: suggestMessageMutation.mutateAsync,
    isLoading: suggestMessageMutation.isPending,
    suggestion: suggestMessageMutation.data,
  };
}

/**
 * Hook for AI homework/assignment generation
 */
export function useAIHomeworkCreator() {
  const { profile } = useAuth();
  const { checkQuota } = useQuotaCheck();

  const generateHomeworkMutation = useMutation({
    mutationFn: async (input: AIHomeworkInput): Promise<AIHomeworkResponse> => {
      // Check AI quota
      const quotaStatus = await checkQuota("ai_homework", 1, {
        showToast: true,
        customMessage:
          "You've reached your AI homework limit. Upgrade for more.",
      });

      if (!quotaStatus.allowed) {
        throw new Error("AI homework quota exceeded");
      }

      // Call Edge Function
      const { data, error } = await supabase.functions.invoke(
        "ai-generate-homework",
        {
          body: {
            ...input,
            tenantId: profile?.tenant_id,
          },
        }
      );

      if (error) throw error;
      return data as AIHomeworkResponse;
    },
    onSuccess: () => {
      toast.success("Homework generated successfully");
    },
    onError: (error: Error) => {
      if (!error.message.includes("quota")) {
        toast.error(`Failed to generate homework: ${error.message}`);
      }
    },
  });

  return {
    generateHomework: generateHomeworkMutation.mutateAsync,
    isLoading: generateHomeworkMutation.isPending,
    homework: generateHomeworkMutation.data,
    reset: generateHomeworkMutation.reset,
  };
}

/**
 * Hook for AI translation
 */
export function useAITranslation() {
  const { profile } = useAuth();
  const { checkQuota } = useQuotaCheck();

  const translateMutation = useMutation({
    mutationFn: async (
      input: AITranslationInput
    ): Promise<AITranslationResponse> => {
      // Check AI quota
      const quotaStatus = await checkQuota("ai_translations", 1, {
        showToast: true,
        customMessage:
          "You've reached your AI translation limit. Upgrade for more.",
      });

      if (!quotaStatus.allowed) {
        throw new Error("AI translation quota exceeded");
      }

      // Call Edge Function
      const { data, error } = await supabase.functions.invoke("ai-translate", {
        body: {
          ...input,
          tenantId: profile?.tenant_id,
        },
      });

      if (error) throw error;
      return data as AITranslationResponse;
    },
    onError: (error: Error) => {
      if (!error.message.includes("quota")) {
        toast.error(`Translation failed: ${error.message}`);
      }
    },
  });

  return {
    translate: translateMutation.mutateAsync,
    isLoading: translateMutation.isPending,
    translation: translateMutation.data,
    reset: translateMutation.reset,
  };
}

// Language options for translation
export const SUPPORTED_LANGUAGES = [
  { code: "en", name: "English" },
  { code: "fr", name: "Français" },
  { code: "sw", name: "Kiswahili" },
] as const;

// Message type templates for AI suggestions
export const MESSAGE_TYPE_PROMPTS = {
  announcement: "Create a formal school announcement",
  reminder: "Create a friendly reminder message",
  notification: "Create a brief notification",
  feedback: "Create constructive feedback",
} as const;
