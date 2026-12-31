/**
 * Sports Hooks
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as sportsApi from "@/lib/api/sports";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { logAuditEvent } from "@/lib/audit/auditLogger";
import { requirePermission } from "@/lib/authorization/checkPermissions";

export type { SportsTeam, SportsEvent, SportsStats, CreateEventInput, CreateSportsTeamInput } from "@/lib/api/sports";

export function useSportsStats() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["sports-stats", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return sportsApi.fetchSportsStats(profile.tenant_id); },
    enabled: !!profile?.tenant_id,
    staleTime: 5 * 60 * 1000,
  });
}

export function useSportsTeams() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["sports-teams", profile?.tenant_id],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return sportsApi.fetchSportsTeams(profile.tenant_id); },
    enabled: !!profile?.tenant_id,
    staleTime: 10 * 60 * 1000,
  });
}

export function useSportsEvents(upcoming = true, limit?: number) {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["sports-events", profile?.tenant_id, upcoming, limit],
    queryFn: async () => { if (!profile?.tenant_id) throw new Error("No tenant"); return sportsApi.fetchSportsEvents(profile.tenant_id, upcoming, limit); },
    enabled: !!profile?.tenant_id,
    staleTime: 2 * 60 * 1000,
  });
}

export function useCreateSportsEvent() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: sportsApi.CreateEventInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "sports_event");
      const result = await sportsApi.createSportsEvent(profile.tenant_id, input);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "sports_event.created", entityType: "sports_event", entityId: result?.id });
      return result;
    },
    onSuccess: () => { toast.success("Event scheduled"); void Promise.all([queryClient.invalidateQueries({ queryKey: ["sports-events"] }), queryClient.invalidateQueries({ queryKey: ["sports-stats"] })]); },
    onError: (error: Error) => toast.error(`Failed: ${error.message}`),
  });
}

/**
 * J095: create one sports team. The stored capability is the authority on the
 * server; this preflight mirrors the pattern of useCreateSportsEvent so the
 * button stays honest in the UI. The intent id travels with the content, so a
 * retry after a lost response or a second-factor step replays the first team.
 */
export function useCreateSportsTeam() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: sportsApi.CreateSportsTeamInput) => {
      if (!profile?.id || !profile?.tenant_id) throw new Error("Not authenticated");
      await requirePermission(profile.id, "create", "sports_team");
      const result = await sportsApi.createSportsTeam(input);
      await logAuditEvent({ userId: profile.id, tenantId: profile.tenant_id, action: "sports_team.created", entityType: "sports_team", entityId: result?.id });
      return result;
    },
    onSuccess: () => { toast.success("Team created"); void Promise.all([queryClient.invalidateQueries({ queryKey: ["sports-teams"] }), queryClient.invalidateQueries({ queryKey: ["sports-stats"] })]); },
    onError: (error: Error) => toast.error(`Failed: ${error.message}`),
  });
}
