/**
 * UpgradeCTA Component
 * Displays upgrade prompt when feature is not available in current plan
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import LockIcon from "@mui/icons-material/Lock";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";

interface UpgradeCTAProps {
  featureKey: string;
  title?: string;
  description?: string;
}

const FEATURE_NAMES: Record<string, { title: string; description: string }> = {
  attendance: {
    title: "Attendance Tracking",
    description: "Track student attendance and generate reports",
  },
  parent_portal: {
    title: "Parent Portal",
    description: "Give parents access to view their child's progress",
  },
  sms_messaging: {
    title: "SMS Messaging",
    description: "Send SMS notifications to parents and students",
  },
  whatsapp_messaging: {
    title: "WhatsApp Messaging",
    description: "Send WhatsApp messages to your community",
  },
  rubrics: {
    title: "Grading Rubrics",
    description: "Create and use detailed grading rubrics",
  },
  analytics_light: {
    title: "Analytics",
    description: "View detailed analytics and reports",
  },
  advanced_analytics: {
    title: "Advanced Analytics",
    description: "Access comprehensive analytics and insights",
  },
  api_access: {
    title: "API Access",
    description: "Integrate with external systems via API",
  },
  lti_integration: {
    title: "LTI Integration",
    description: "Connect with learning management systems",
  },
  sso: {
    title: "Single Sign-On",
    description: "Enable SSO for your institution",
  },
};

export function UpgradeCTA({ featureKey, title, description }: UpgradeCTAProps) {
  const navigate = useNavigate();
  const featureInfo = FEATURE_NAMES[featureKey] || {
    title: "Premium Feature",
    description: "This feature is available on higher tier plans",
  };

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <div className="flex items-start gap-4">
          <div className="p-2 bg-primary/10 rounded-lg">
            <LockIcon className="h-6 w-6 text-primary" />
          </div>
          <div className="flex-1">
            <CardTitle className="text-lg">
              {title || featureInfo.title}
            </CardTitle>
            <CardDescription className="mt-1">
              {description || featureInfo.description}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Button
          onClick={() => navigate("/settings/billing")}
          className="w-full"
          size="lg"
        >
          Upgrade Your Plan
          <ArrowForwardIcon className="ml-2 h-4 w-4" />
        </Button>
      </CardContent>
    </Card>
  );
}
