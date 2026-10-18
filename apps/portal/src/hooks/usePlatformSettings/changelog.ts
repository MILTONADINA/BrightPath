/**
 * Changelog hooks
 */

import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import {
  fetchChangelogEntries,
  type ChangelogEntry,
} from "@/lib/api/platform";

const CHANGELOG_UNAVAILABLE =
  "Changelog changes are unavailable until durable CRUD and publish endpoints are implemented";

export function useChangelogEntries() {
  return useQuery({
    queryKey: ["platform-changelog"],
    queryFn: fetchChangelogEntries,
    staleTime: 5 * 60 * 1000,
  });
}

export function useSaveChangelogEntry() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (entry: ChangelogEntry) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      void entry;
      throw new Error(CHANGELOG_UNAVAILABLE);
    },
    onError: (error: Error) => {
      toast.error(`Failed to save: ${error.message}`);
    },
  });
}

export function useDeleteChangelogEntry() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      void id;
      throw new Error(CHANGELOG_UNAVAILABLE);
    },
    onError: (error: Error) => {
      toast.error(`Failed to delete: ${error.message}`);
    },
  });
}

export function usePublishChangelogEntry() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");

      void id;
      throw new Error(CHANGELOG_UNAVAILABLE);
    },
    onError: (error: Error) => {
      toast.error(`Failed to publish: ${error.message}`);
    },
  });
}
