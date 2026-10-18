import { useQuery } from "@tanstack/react-query";
import * as communicationApi from "@/lib/api/communication";

export type { DeliveryStatus } from "@/lib/api/communication";

export function useDeliveryTracking(messageId?: string) {
  const { data: deliveryStatus, isLoading, error } = useQuery({
    queryKey: ["delivery-status", messageId],
    queryFn: async () => {
      if (!messageId) throw new Error("Message ID is required");
      return communicationApi.getDeliveryStatus(messageId);
    },
    enabled: !!messageId,
  });

  return { deliveryStatus, isLoading, error };
}
