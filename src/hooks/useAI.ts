/**
 * AI Hooks - with authorization and audit logging
 */

import { useMutation, useQuery } from "@tanstack/react-query";
import * as aiApi from "@/lib/api/ai";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { useQuotaCheck } from "./useQuotaCheck";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";

// Re-export types and constants from API
export type { AISettings, AISuggestionResponse, AIHomeworkInput, AIHomeworkResponse, AITranslationInput, AITranslationResponse } from "@/lib/api/ai";
export { SUPPORTED_LANGUAGES, MESSAGE_TYPE_PROMPTS } from "@/lib/api/ai";

export function useAISettings() {
  const { profile } = useAuth();

  const { data: settings, isLoading } = useQuery({
    queryKey: ["ai-settings", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return aiApi.fetchAISettings(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });

  return { settings, isLoading, isAIEnabled: settings?.templates_enabled ?? false };
}

export function useAIMessageDraft() {
  const { profile } = useAuth();
  const { checkQuota } = useQuotaCheck();

  const suggestMessageMutation = useMutation({
    mutationFn: async ({ context, recipientType, messageType }: {
      context: string;
      recipientType: "parent" | "student" | "staff";
      messageType: "announcement" | "reminder" | "notification" | "feedback";
    }): Promise<aiApi.AISuggestionResponse> => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "ai_messages");

      const quotaStatus = await checkQuota("ai_messages", 1, {
        showToast: true,
        customMessage: "You've reached your AI message limit. Upgrade for more.",
      });

      if (!quotaStatus.allowed) throw new Error("AI message quota exceeded");

      const result = await aiApi.suggestMessage(context, recipientType, messageType, profile?.tenant_id);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "ai.message_generated", entityType: "ai_message",
        details: { recipientType, messageType },
      });

      return result;
    },
    onError: (error: Error) => {
      if (!error.message.includes("quota")) {
        toast.error(`Failed to generate suggestion: ${error.message}`);
      }
    },
  });

  return { suggestMessage: suggestMessageMutation.mutateAsync, isLoading: suggestMessageMutation.isPending, suggestion: suggestMessageMutation.data };
}

export function useAIHomeworkCreator() {
  const { profile } = useAuth();
  const { checkQuota } = useQuotaCheck();

  const generateHomeworkMutation = useMutation({
    mutationFn: async (input: aiApi.AIHomeworkInput): Promise<aiApi.AIHomeworkResponse> => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "ai_homework");

      const quotaStatus = await checkQuota("ai_homework", 1, {
        showToast: true,
        customMessage: "You've reached your AI homework limit. Upgrade for more.",
      });

      if (!quotaStatus.allowed) throw new Error("AI homework quota exceeded");

      const result = await aiApi.generateHomework(input, profile?.tenant_id);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "ai.homework_generated", entityType: "ai_homework",
        details: { subject: input.subject, gradeLevel: input.gradeLevel },
      });

      return result;
    },
    onSuccess: () => { toast.success("Homework generated successfully"); },
    onError: (error: Error) => {
      if (!error.message.includes("quota")) {
        toast.error(`Failed to generate homework: ${error.message}`);
      }
    },
  });

  return { generateHomework: generateHomeworkMutation.mutateAsync, isLoading: generateHomeworkMutation.isPending, homework: generateHomeworkMutation.data, reset: generateHomeworkMutation.reset };
}

export function useAITranslation() {
  const { profile } = useAuth();
  const { checkQuota } = useQuotaCheck();

  const translateMutation = useMutation({
    mutationFn: async (input: aiApi.AITranslationInput): Promise<aiApi.AITranslationResponse> => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "ai_translations");

      const quotaStatus = await checkQuota("ai_translations", 1, {
        showToast: true,
        customMessage: "You've reached your AI translation limit. Upgrade for more.",
      });

      if (!quotaStatus.allowed) throw new Error("AI translation quota exceeded");

      const result = await aiApi.translateText(input, profile?.tenant_id);

      await logAuditEvent({
        userId: profile.id, tenantId: profile.tenant_id,
        action: "ai.translation_generated", entityType: "ai_translation",
        details: { targetLanguage: input.targetLanguage },
      });

      return result;
    },
    onError: (error: Error) => {
      if (!error.message.includes("quota")) {
        toast.error(`Translation failed: ${error.message}`);
      }
    },
  });

  return { translate: translateMutation.mutateAsync, isLoading: translateMutation.isPending, translation: translateMutation.data, reset: translateMutation.reset };
}
