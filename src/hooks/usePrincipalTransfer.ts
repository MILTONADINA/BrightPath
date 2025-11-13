import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext.ts";

export type TransferStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

export interface PrincipalTransferRequest {
  id: string;
  tenant_id: string;
  requested_by: string;
  new_email: string;
  reason: string | null;
  status: TransferStatus;
  decided_by: string | null;
  decided_at: string | null;
  created_at: string;
  updated_at: string;
}

// Hook for admins to view their tenant's request
export function useCurrentTransferRequest() {
  const { profile } = useAuth();
  return useQuery({
    queryKey: ["principal-transfer-current", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data, error } = await supabase
        .from("principal_transfer_requests")
        .select(`
          id,
          tenant_id,
          requested_by,
          new_email,
          reason,
          status,
          decided_at,
          decided_by,
          created_at,
          updated_at
        `)
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      return data as PrincipalTransferRequest | null;
    },
    enabled: !!profile?.tenant_id,
  });
}

// Hook for vendors to view all pending requests
export function usePendingTransferRequests() {
  return useQuery({
    queryKey: ["principal-transfer-pending"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("principal_transfer_requests")
        .select(`*`)
        .eq("status", "PENDING")
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (data && data.length > 0) {
        const requesterIds = [...new Set(data.map(r => r.requested_by))];
        const tenantIds = [...new Set(data.map(r => r.tenant_id))];

        const [
          { data: requesters },
          { data: tenants }
        ] = await Promise.all([
          supabase
            .from("profiles")
            .select("id, full_name, email")
            .in("id", requesterIds),
          supabase
            .from("tenants")
            .select("id, name")
            .in("id", tenantIds)
        ]);

        const dataWithDetails = data.map(request => ({
          ...request,
          requester: requesters?.find(p => p.id === request.requested_by) || null,
          tenant: tenants?.find(t => t.id === request.tenant_id) || null,
        }));

        return dataWithDetails;
      }

      return data;
    },
  });
}

// Hook to create a new transfer request
export function useCreateTransferRequest() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { newEmail: string; reason?: string }) => {
      // Get current user's tenant
      const { data: user } = await supabase.auth.getUser();
      if (!user.user?.id) throw new Error("User not authenticated");

      const { data: profile } = await supabase
        .from("profiles")
        .select("tenant_id")
        .eq("id", user.user.id)
        .maybeSingle();

      if (!profile?.tenant_id) throw new Error("Tenant not found");

      const { data: result, error } = await supabase
        .from("principal_transfer_requests")
        .insert({
          tenant_id: profile.tenant_id,
          requested_by: (await supabase.auth.getUser()).data.user!.id,
          new_email: data.newEmail,
          reason: data.reason || null,
          status: "PENDING",
        })
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Failed to create transfer request");
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["principal-transfer-current"] });
      toast({
        title: "Request Submitted",
        description: "Principal transfer request has been sent to vendor for approval.",
      });
    },
    onError: (error: unknown) => {
      const message = (error instanceof Error ? error.message : String(error)).includes("uniq_pending_principal_request")
        ? "You already have a pending principal transfer request"
        : (error instanceof Error ? error.message : String(error));

      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    },
  });
}

// Hook to cancel a pending request
export function useCancelTransferRequest() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (requestId: string) => {
      const { error } = await supabase
        .from("principal_transfer_requests")
        .update({ status: "CANCELLED" })
        .eq("id", requestId)
        .eq("status", "PENDING");

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["principal-transfer-current"] });
      toast({
        title: "Request Cancelled",
        description: "Principal transfer request has been cancelled.",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });
}

// Hook for vendors to approve/reject requests
export function useDecideTransferRequest() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      requestId: string;
      decision: "APPROVED" | "REJECTED";
      retirePrevious?: boolean;
    }) => {
      // Call edge function to handle the complex approval logic
      const { data: result, error } = await supabase.functions.invoke(
        "handle-principal-transfer",
        {
          body: {
            requestId: data.requestId,
            decision: data.decision,
            retirePrevious: data.retirePrevious || false,
          },
        }
      );

      if (error) throw error;
      return result;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["principal-transfer-pending"] });
      toast({
        title: variables.decision === "APPROVED" ? "Request Approved" : "Request Rejected",
        description: `Principal transfer request has been ${variables.decision.toLowerCase()}.`,
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Error",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });
}
