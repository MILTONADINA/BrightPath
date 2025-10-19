/**
 * MFA Settings Page
 * Full page for MFA configuration (admin only)
 */

import { MFASetup } from "@/components/mfa/MFASetup";
import { useAuth } from "@/contexts/AuthContext";
import { Navigate } from "react-router-dom";

export default function MFASettings() {
  const { hasRole } = useAuth();

  // Only allow admins and principals
  if (!hasRole("admin") && !hasRole("principal")) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-4xl">
      <div className="mb-8 sm:mb-6">
        <h1 className="text-5xl sm:text-3xl font-bold">Security Settings</h1>
        <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">
          Manage multi-factor authentication for your account
        </p>
      </div>

      <MFASetup />
    </div>
  );
}
