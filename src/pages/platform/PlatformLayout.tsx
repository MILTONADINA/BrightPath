/**
 * Platform Console Layout
 * Only accessible to platform_admin role
 * Business-only data - no school PII
 */

import { Navigate, Outlet } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";

export default function PlatformLayout() {
  const { user } = useAuth();

  // Check if user is platform admin
  const { data: isPlatformAdmin, isLoading } = useQuery({
    queryKey: ["platform-admin", user?.id],
    queryFn: async () => {
      if (!user?.id) return false;

      // @ts-expect-error - platform schema
      const { data, error } = await (supabase as Record<string, unknown>)
        .from("platform_admins")
        .select("id")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .maybeSingle();

      return !!data && !error;
    },
    enabled: !!user?.id,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!isPlatformAdmin) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-6">
        <Outlet />
      </div>
    </div>
  );
}
