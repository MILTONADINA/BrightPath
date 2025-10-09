/**
 * UpgradeCTA Component
 * Shows upgrade prompts when feature is not available
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Lock, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface UpgradeCTAProps {
  featureKey: string;
  compact?: boolean;
}

const FEATURE_NAMES: Record<string, { name: string; description: string; plan: string }> = {
  attendance: {
    name: "Attendance Tracking",
    description: "Track student attendance per lesson and homeroom",
    plan: "Basic",
  },
  parent_portal: {
    name: "Parent Portal",
    description: "Give parents access to view grades, attendance, and fees",
    plan: "Basic",
  },
  fee_invoices: {
    name: "Fee Invoices",
    description: "Generate and manage fee invoices automatically",
    plan: "Basic",
  },
  sms_notifications: {
    name: "SMS Notifications",
    description: "Send SMS alerts to parents and students",
    plan: "Basic",
  },
  whatsapp_connector: {
    name: "WhatsApp Messaging",
    description: "Send notifications via WhatsApp",
    plan: "Standard",
  },
  analytics: {
    name: "Analytics Dashboard",
    description: "View attendance and assignment completion analytics",
    plan: "Standard",
  },
  rubrics: {
    name: "Grading Rubrics",
    description: "Create detailed rubrics for assessments",
    plan: "Standard",
  },
  api_access: {
    name: "API Access",
    description: "Integrate with external systems via REST API",
    plan: "Advanced",
  },
  sso: {
    name: "Single Sign-On",
    description: "Enable SAML/OIDC authentication",
    plan: "Advanced",
  },
  custom_reports: {
    name: "Custom Reports",
    description: "Create and export custom analytics reports",
    plan: "Advanced",
  },
};

export function UpgradeCTA({ featureKey, compact = false }: UpgradeCTAProps) {
  const navigate = useNavigate();
  const feature = FEATURE_NAMES[featureKey] || {
    name: "Premium Feature",
    description: "Upgrade your plan to access this feature",
    plan: "Higher tier",
  };

  if (compact) {
    return (
      <div className="flex items-center gap-3 p-3 border border-dashed rounded-lg bg-muted/50">
        <Lock className="h-5 w-5 text-muted-foreground" />
        <div className="flex-1">
          <p className="text-sm font-medium">{feature.name}</p>
          <p className="text-xs text-muted-foreground">Requires {feature.plan} plan</p>
        </div>
        <Button size="sm" onClick={() => navigate("/settings/subscription")}>
          Upgrade
        </Button>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-full bg-primary/10">
            <Lock className="h-6 w-6 text-primary" />
          </div>
          <div>
            <CardTitle className="flex items-center gap-2">
              {feature.name}
              <Sparkles className="h-4 w-4 text-primary" />
            </CardTitle>
            <CardDescription>Available on {feature.plan} plan and higher</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">{feature.description}</p>
        <Button onClick={() => navigate("/settings/subscription")} className="w-full">
          <Sparkles className="mr-2 h-4 w-4" />
          Upgrade Now
        </Button>
      </CardContent>
    </Card>
  );
}
