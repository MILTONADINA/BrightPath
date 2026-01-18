import { useQuery } from "@tanstack/react-query";
import { fetchUserRoles } from "@/lib/api/staff";

export function usePlatformAdmin(userId?: string) {
  return useQuery({
    queryKey: ["platform-admin", userId],
    queryFn: async () => {
      if (!userId) return false;
      const roles = await fetchUserRoles(userId);
      return roles.some(r => r.role === "platform_admin");
    },
    enabled: !!userId,
  });
}
