/**
 * TVET - industry partner mutations
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { createPartner, type CreatePartnerPayload, type Partner } from "@/lib/api/tvet";

export function useCreateTVETPartner() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { profile } = useAuth();

  return useMutation<Partner, Error, CreatePartnerPayload>({
    mutationFn: async (payload: CreatePartnerPayload) => {
      if (!profile?.tenant_id) throw new Error("Not authenticated");
      // tenant_id is derived server-side from the JWT — never sent in the body.
      return createPartner(payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["tvet-partners"] });
      await queryClient.invalidateQueries({ queryKey: ["liaison-stats"] });
      toast({
        title: "Partner Added",
        description: "The industry partner has been created.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: `Failed to add partner: ${error.message}`,
        variant: "destructive",
      });
    },
  });
}
