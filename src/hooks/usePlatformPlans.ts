import { useQuery } from "@tanstack/react-query";
import { fetchPlatformPlans } from "@/lib/api/plans";

export function usePlatformPlans() {
  return useQuery({
    queryKey: ["platform-plans"],
    queryFn: () => fetchPlatformPlans(),
  });
}
