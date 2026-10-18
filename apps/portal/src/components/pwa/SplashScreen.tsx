/**
 * PWA Splash Screen
 * Shows school logo and branding during app load
 * Matches specification: Splash screen with school logo
 */

import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { backendApi } from "@/lib/api/backendApi";
import SchoolIcon from "@mui/icons-material/School";

export function SplashScreen() {
  const { profile } = useAuth();
  const [show, setShow] = useState(true);

  const { data: school } = useQuery({
    queryKey: ["school-logo", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;
      const { data } = await backendApi.get(`/organization/schools/${profile.school_id}/basic`);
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
    <Box sx={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'background.default' }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
        {school?.logo_url ? (
          <Box
            component="img"
            src={school.logo_url}
            alt={school.name || "School Logo"}
            sx={{ height: 96, width: 96, objectFit: 'contain' }}
          />
        ) : (
          <Box sx={{ display: 'flex', height: 96, width: 96, alignItems: 'center', justifyContent: 'center', borderRadius: '50%', bgcolor: 'primary.main' }}>
            <SchoolIcon sx={{ height: 48, width: 48, color: 'primary.contrastText' }} />
          </Box>
        )}
        <Box sx={{ textAlign: 'center' }}>
          <Box component="h1" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{school?.name || "BrightPath"}</Box>
          <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Loading...</Box>
        </Box>
      </Box>
    </Box>
  );
}
