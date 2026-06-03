import { useQuery } from "@tanstack/react-query";
import { fetchNetworks, type Network } from "@/lib/api/system";

export type { Network };

export function useNetworks() {
  return useQuery({
    queryKey: ["networks"],
    queryFn: () => fetchNetworks(),
  });
}
