/**
 * Feature Gate Component
 * Controls access to features based on roles and plan entitlements
 */

import { ReactNode } from "react";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Lock, TrendingUp } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

interface FeatureGateProps {
  featureKey: string;
  requiredRoles?: AppRole[];
  children: ReactNode;
  fallback?: ReactNode;
  showUpgradePrompt?: boolean;
}

export function FeatureGate({
  featureKey,
  requiredRoles,
  children,
  fallback,
  showUpgradePrompt = true
}: FeatureGateProps) {
  const { checkAccess } = useFeatureAccess();
  const navigate = useNavigate();

  const access = checkAccess(featureKey, requiredRoles);

  if (access.allowed) {
    return <>{children}</>;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  if (!showUpgradePrompt) {
    return null;
  }

  return (
    <Alert>
      {access.requiresUpgrade ? (
        <TrendingUp className="h-4 w-4" />
      ) : (
        <Lock className="h-4 w-4" />
      )}
      <AlertTitle>
        {access.requiresUpgrade ? "Upgrade Required" : "Access Restricted"}
      </AlertTitle>
      <AlertDescription className="space-y-3">
        <p>{access.reason}</p>
        {access.requiresUpgrade && (
          <Button
            onClick={() => navigate("/settings/subscription")}
            variant="outline"
            size="sm"
          >
            <TrendingUp className="mr-2 h-4 w-4" />
            Upgrade Plan
          </Button>
        )}
        {access.missingRole && (
          <p className="text-sm text-muted-foreground">
            Contact your administrator for access.
          </p>
        )}
      </AlertDescription>
    </Alert>
  );
}
