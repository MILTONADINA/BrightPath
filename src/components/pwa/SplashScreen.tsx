/**
 * PWA Splash Screen
 * Shows school logo and branding during app load
 * Matches specification: Splash screen with school logo
 */

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import SchoolIcon from "@mui/icons-material/School";

export function SplashScreen() {
  const { profile } = useAuth();
  const [show, setShow] = useState(true);

  const { data: school } = useQuery({
    queryKey: ["school-logo", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;
      const { data } = await supabase
        .from("organizations")
        .select("name")
        .eq("id", profile.school_id)
        .maybeSingle();
      return data;
    },
    enabled: !!profile?.school_id,
  });

  useEffect(() => {
    // Hide splash after 2 seconds
    const timer = setTimeout(() => {
      setShow(false);
    }, 2000);

    return () => clearTimeout(timer);
  }, []);

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        {school?.logo_url ? (
          <img
            src={school.logo_url}
            alt={school.name || "School Logo"}
            className="h-24 w-24 object-contain"
          />
        ) : (
          <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary">
            <SchoolIcon className="h-12 w-12 text-primary-foreground" />
          </div>
        )}
        <div className="text-center">
          <h1 className="text-2xl font-bold">{school?.name || "SchoolHub"}</h1>
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    </div>
  );
}

