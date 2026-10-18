/**
 * UpgradeCTA Component
 * Displays upgrade prompt when feature is not available in current plan
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import LockIcon from "@mui/icons-material/Lock";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { Box } from "@mui/material";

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
    <Card sx={{ borderColor: 'primary.light' }}>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
          <Box sx={{ p: 1, borderRadius: 2, bgcolor: 'primary.light', opacity: 0.9 }}>
            <LockIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
          </Box>
          <Box sx={{ flex: 1 }}>
            <CardTitle sx={{ fontSize: '1.125rem' }}>
              {title || featureInfo.title}
            </CardTitle>
            <CardDescription sx={{ mt: 0.5 }}>
              {description || featureInfo.description}
            </CardDescription>
          </Box>
        </Box>
      </CardHeader>
      <CardContent>
        <Button
          onClick={() => { void navigate("/settings/billing"); /* navigate result is handled by the router */ }}
          sx={{ width: '100%' }}
          size="lg"
        >
          Upgrade Your Plan
          <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
        </Button>
      </CardContent>
    </Card>
  );
}
