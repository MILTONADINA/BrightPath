/**
 * Hook for fee reminders data fetching and mutations
 * Extracted from FeeRemindersPage
 */

import { useState } from "react";
import {
  useFeeReminderRules,
  useMessageTemplates,
  useCreateFeeReminderRule,
  useUpdateFeeReminderRule,
  useDeleteFeeReminderRule,
  useCreateMessageTemplate,
  useFeeReminderStats,
  useFeeReminderLogs,
} from "@/hooks/useFeeReminders";
import { toast } from "sonner";

const INITIAL_RULE = {
  name: "",
  trigger_type: "before_due" as "before_due" | "on_due" | "after_due",
  days_offset: 7,
  channels: ["sms"] as string[],
  message_template_id: "",
  is_enabled: true,
};

const INITIAL_TEMPLATE = {
  name: "",
  content: "",
  channel: "sms" as const,
};

export type NewRuleData = typeof INITIAL_RULE;
export type NewTemplateData = typeof INITIAL_TEMPLATE;

export function useFeeRemindersData() {
  const rulesQuery = useFeeReminderRules();
  const templatesQuery = useMessageTemplates();
  const statsQuery = useFeeReminderStats();
  const logsQuery = useFeeReminderLogs({ limit: 50 });
  const { data: rules, isLoading: rulesLoading } = rulesQuery;
  const templates = templatesQuery.data?.data;
  const { data: stats } = statsQuery;
  const { data: logs } = logsQuery;

  const createRule = useCreateFeeReminderRule();
  const updateRule = useUpdateFeeReminderRule();
  const deleteRule = useDeleteFeeReminderRule();
  const createTemplate = useCreateMessageTemplate();

  const [isAddRuleOpen, setIsAddRuleOpen] = useState(false);
  const [isAddTemplateOpen, setIsAddTemplateOpen] = useState(false);
  const [newRule, setNewRule] = useState(INITIAL_RULE);
  const [newTemplate, setNewTemplate] = useState(INITIAL_TEMPLATE);

  const handleCreateRule = () => {
    // Empty template id must be dropped, not sent as "" — the backend DTO
    // validates message_template_id as a UUID (400 on empty string).
    const { message_template_id, ...rest } = newRule;
    createRule.mutate(
      message_template_id ? { ...rest, message_template_id } : rest,
      {
        onSuccess: () => {
          setIsAddRuleOpen(false);
          setNewRule(INITIAL_RULE);
          toast.success("Reminder rule created");
        },
      },
    );
  };

  const handleCreateTemplate = () => {
    // The form state is {name, content, channel}; the mutation's
    // CreateTemplateInput is {name, category, body}. Remap, else category/body
    // arrive undefined and the create 400s.
    createTemplate.mutate(
      {
        name: newTemplate.name,
        category: newTemplate.channel,
        body: newTemplate.content,
      },
      {
        onSuccess: () => {
          setIsAddTemplateOpen(false);
          setNewTemplate(INITIAL_TEMPLATE);
          toast.success("Template created");
        },
      },
    );
  };

  const handleToggleRule = (ruleId: string, currentStatus: boolean) => {
    updateRule.mutate({ id: ruleId, is_enabled: !currentStatus });
  };

  const handleDeleteRule = (ruleId: string) => {
    if (confirm("Are you sure you want to delete this reminder rule?")) {
      deleteRule.mutate(ruleId);
    }
  };

  return {
    rules,
    rulesTotal: rulesQuery.total,
    rulesActiveTotal: rulesQuery.activeTotal,
    rulesHasMore: rulesQuery.hasNextPage,
    rulesFetchingMore: rulesQuery.isFetchingNextPage,
    rulesLoadMoreError: rulesQuery.loadMoreError,
    rulesSnapshotConflict: rulesQuery.snapshotConflict,
    restartRulesFromFirstPage: rulesQuery.restartFromFirstPage,
    fetchMoreRules: rulesQuery.fetchNextPage,
    rulesLoading,
    isLoading:
      rulesQuery.isLoading ||
      templatesQuery.isLoading ||
      statsQuery.isLoading ||
      logsQuery.isLoading,
    error:
      rulesQuery.error ||
      templatesQuery.error ||
      statsQuery.error ||
      logsQuery.error,
    refetch: async () => {
      await Promise.all([
        rulesQuery.refetch(),
        templatesQuery.refetch(),
        statsQuery.refetch(),
        logsQuery.refetch(),
      ]);
    },
    templates,
    stats,
    logs,
    createRule,
    createTemplate,
    deleteRule,
    isAddRuleOpen,
    setIsAddRuleOpen,
    isAddTemplateOpen,
    setIsAddTemplateOpen,
    newRule,
    setNewRule,
    newTemplate,
    setNewTemplate,
    handleCreateRule,
    handleCreateTemplate,
    handleToggleRule,
    handleDeleteRule,
  };
}
