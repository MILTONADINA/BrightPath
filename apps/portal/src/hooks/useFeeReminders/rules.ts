/**
 * Fee Reminders - rules CRUD
 */

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { requirePermission } from "@/lib/authorization/checkPermissions";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import type { FeeReminderRule } from "@/lib/api/financial";
import {
  classifyInfiniteFinanceFailure,
  financeNextPageParam,
  financeQueryAuthority,
  useAuthoritativeFinanceContinuation,
} from "@/hooks/finance-query-state";

/**
 * Mirrors the backend CreateFeeReminderRuleDto exactly. Typing this as the
 * `Omit` of the canonical entity (the same shape `createFeeReminderRule`
 * accepts) makes any future field drift fail at compile time rather than at
 * runtime with a 400 from the global ValidationPipe (whitelist +
 * forbidNonWhitelisted).
 */
export type CreateRuleInput = Omit<
  FeeReminderRule,
  "id" | "tenant_id" | "created_at"
>;

export function useFeeReminderRules() {
  const { profile, roles, user } = useAuth();
  const queryClient = useQueryClient();
  const authority = financeQueryAuthority({ profile, roles, user });
  const queryKey = ["fee-reminder-rules", authority] as const;

  const query = useInfiniteQuery({
    queryKey,
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      if (!profile?.tenant_id) throw new Error("No tenant context");
      return financialApi.fetchFeeReminderRules({
        limit: 100,
        ...(pageParam ? { after: pageParam } : {}),
      });
    },
    getNextPageParam: financeNextPageParam,
    enabled: !!profile?.tenant_id,
  });
  const pages = query.data?.pages;
  const continuation = useAuthoritativeFinanceContinuation(
    query,
    queryClient,
    queryKey,
    { generationBound: true },
  );
  const failure = classifyInfiniteFinanceFailure({
    error: query.error,
    generationBound: true,
    hasPages: Boolean(pages),
    isFetchNextPageError: query.isFetchNextPageError,
  });
  const snapshotConflict = failure.snapshotConflict || continuation.snapshotConflict;
  return {
    ...query,
    fetchNextPage: continuation.fetchNextPage,
    refetch: continuation.refetch,
    data: snapshotConflict ? undefined : pages?.flatMap((page) => page.data),
    total: snapshotConflict ? undefined : pages?.[0]?.meta.total,
    activeTotal: snapshotConflict ? undefined : pages?.[0]?.meta.activeTotal,
    loadMoreError: failure.continuationError ?? continuation.contractError,
    restartFromFirstPage: continuation.restartFromFirstPage,
    snapshotConflict,
    // A failed continuation must not promote retained rows into a whole-page
    // failure. The caller renders the continuation error beside those rows.
    isError: failure.suppressQueryError ? false : query.isError,
    error: failure.suppressQueryError ? null : query.error,
  };
}

export function useCreateFeeReminderRule() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateRuleInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "create", "fee_reminder_rules");

      // createFeeReminderRule(rule) derives tenant from the JWT and posts the
      // body straight through. `input` already matches the backend DTO
      // (trigger_type/days_offset/channels/message_template_id/is_enabled), so
      // forward it verbatim — adding non-whitelisted keys would 400.
      const result = await financialApi.createFeeReminderRule(input);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "fee_reminder_rule.created",
        entityType: "fee_reminder_rule",
        entityId: result?.id,
        details: { name: input.name, triggerType: input.trigger_type },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["fee-reminder-rules"] });
      toast.success("Fee reminder rule created");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create rule: ${error.message}`);
    },
  });
}

export function useUpdateFeeReminderRule() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      ...updates
    }: Partial<financialApi.FeeReminderRule> & { id: string }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "fee_reminder_rules", id);

      const result = await financialApi.updateFeeReminderRule(id, updates);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "fee_reminder_rule.updated",
        entityType: "fee_reminder_rule",
        entityId: id,
        details: { updates },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["fee-reminder-rules"] });
      toast.success("Fee reminder rule updated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to update rule: ${error.message}`);
    },
  });
}

export function useDeleteFeeReminderRule() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ruleId: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "delete", "fee_reminder_rules", ruleId);

      const result = await financialApi.deleteFeeReminderRule(ruleId);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "fee_reminder_rule.deleted",
        entityType: "fee_reminder_rule",
        entityId: ruleId,
        details: { deleted: true },
      });

      return result;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["fee-reminder-rules"] });
      toast.success("Fee reminder rule deleted");
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete rule: ${error.message}`);
    },
  });
}

export function useToggleFeeReminderRule() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      is_active,
    }: {
      id: string;
      is_active: boolean;
    }) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "update", "fee_reminder_rules", id);

      const result = await financialApi.toggleFeeReminderRule(id, is_active);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: is_active ? "fee_reminder_rule.activated" : "fee_reminder_rule.deactivated",
        entityType: "fee_reminder_rule",
        entityId: id,
        details: { is_active },
      });

      return result;
    },
    onSuccess: async (_, { is_active }) => {
      await queryClient.invalidateQueries({ queryKey: ["fee-reminder-rules"] });
      toast.success(is_active ? "Rule activated" : "Rule deactivated");
    },
    onError: (error: Error) => {
      toast.error(`Failed to toggle rule: ${error.message}`);
    },
  });
}
