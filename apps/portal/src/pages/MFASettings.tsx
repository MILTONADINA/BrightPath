/**
 * MFA Settings Page
 * Full page for MFA configuration (admin only)
 */

import { MFASetup } from "@/components/mfa/MFASetup";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";
import Box from "@mui/material/Box";

export default function MFASettings() {
  const { hasRole } = useAuth();

  // Only allow admins and principals
  if (!hasRole("admin") && !hasRole("principal")) {
    return <Navigate to="/" replace />;
  }

  return (
    <Box sx={{ px: { sm: 2 }, py: { sm: 4 } ,  maxWidth: '56rem', mx: 'auto', px: 3, py: 5 }}>
      <Box sx={{ mb: { sm: 3 } ,  mb: 4 }}>
        <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>Security Settings</Box>
        <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 1 } }}>
          Manage multi-factor authentication for your account
        </Box>
      </Box>

      <MFASetup />
    </Box>
  );
}
