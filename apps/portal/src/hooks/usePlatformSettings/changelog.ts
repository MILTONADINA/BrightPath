/**
 * Changelog hooks
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchChangelogEntries,
  saveChangelogEntries,
  type ChangelogEntry,
} from "@/lib/api/platform";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

export function useChangelogEntries() {
  return useQuery({
    queryKey: ["platform-changelog"],
    queryFn: fetchChangelogEntries,
    staleTime: 5 * 60 * 1000,
  });
}

export function useSaveChangelogEntry() {
  const queryClient = useQueryClient();
  const { data: existingEntries } = useChangelogEntries();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (entry: ChangelogEntry) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "manage", "changelog");

      const existing = existingEntries || [];
      const isNew = !existing.find(e => e.id === entry.id);
      const updated = isNew
        ? [entry, ...existing]
        : existing.map(e => (e.id === entry.id ? entry : e));
      await saveChangelogEntries(updated);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: isNew ? "changelog.created" : "changelog.updated",
        entityType: "changelog_entry",
        entityId: entry.id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-changelog"] });
      toast.success("Entry saved");
    },
    onError: (error: Error) => {
      toast.error(`Failed to save: ${error.message}`);
    },
  });
}

export function useDeleteChangelogEntry() {
  const queryClient = useQueryClient();
  const { data: existingEntries } = useChangelogEntries();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "manage", "changelog");

      const updated = (existingEntries || []).filter(e => e.id !== id);
      await saveChangelogEntries(updated);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "changelog.deleted",
        entityType: "changelog_entry",
        entityId: id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-changelog"] });
      toast.success("Entry deleted");
    },
  });
}

export function usePublishChangelogEntry() {
  const queryClient = useQueryClient();
  const { data: existingEntries } = useChangelogEntries();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      await requirePermission(profile.id, "manage", "changelog");

      const updated = (existingEntries || []).map(e =>
        e.id === id
          ? { ...e, is_published: true, published_at: new Date().toISOString() }
          : e
      );
      await saveChangelogEntries(updated);

      await logAuditEvent({
        userId: profile.id,
        tenantId: profile.tenant_id,
        action: "changelog.published",
        entityType: "changelog_entry",
        entityId: id,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["platform-changelog"] });
      toast.success("Entry published");
    },
  });
}
