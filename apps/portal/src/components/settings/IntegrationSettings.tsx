import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import Box from "@mui/material/Box";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import SettingsIcon from "@mui/icons-material/Settings";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { PaymentGatewaySettings } from "./PaymentGatewaySettings";
import { useState } from "react";

interface Integration {
  id: string;
  name: string;
  description: string;
  icon: string;
  enabled: boolean;
  configured: boolean;
  category: string;
}

export function IntegrationSettings() {
  const [showPaymentSettings, setShowPaymentSettings] = useState(false);
  const integrations: Integration[] = [
    // AI Assistants
    {
      id: "ai_notes",
      name: "AI Notes Generator",
      description: "Generate study notes from course materials using AI",
      icon: "📝",
      enabled: true,
      configured: true,
      category: "AI Tools",
    },
    {
      id: "ai_homework",
      name: "AI Homework Creator",
      description: "Create homework assignments with AI assistance",
      icon: "✏️",
      enabled: true,
      configured: true,
      category: "AI Tools",
    },
    {
      id: "ai_quiz",
      name: "AI Quiz Generator",
      description: "Generate quizzes and assessments automatically",
      icon: "🎯",
      enabled: true,
      configured: true,
      category: "AI Tools",
    },
    {
      id: "ai_grading",
      name: "AI Grading Assistant",
      description: "Assist with grading and feedback generation",
      icon: "📊",
      enabled: false,
      configured: false,
      category: "AI Tools",
    },
    // Productivity
    {
      id: "google_workspace",
      name: "Google Workspace",
      description: "Connect Google Drive, Classroom, Calendar & Meet",
      icon: "🔵",
      enabled: false,
      configured: false,
      category: "Productivity",
    },
    {
      id: "microsoft_365",
      name: "Microsoft 365",
      description: "Connect Teams, OneDrive, Outlook & SharePoint",
      icon: "🟦",
      enabled: false,
      configured: false,
      category: "Productivity",
    },
    // Payments
    {
      id: "mpesa",
      name: "M-Pesa",
      description: "Accept mobile money payments from parents",
      icon: "💳",
      enabled: true,
      configured: true,
      category: "Payments",
    },
    // Communication
    {
      id: "africas_talking",
      name: "Africa's Talking",
      description: "Send SMS and voice notifications",
      icon: "📱",
      enabled: false,
      configured: false,
      category: "Communication",
    },
    {
      id: "whatsapp",
      name: "WhatsApp Business",
      description: "Send WhatsApp messages to parents",
      icon: "💬",
      enabled: false,
      configured: false,
      category: "Communication",
    },
    // Education
    {
      id: "google_classroom",
      name: "Google Classroom",
      description: "Sync with Google Classroom",
      icon: "🎓",
      enabled: false,
      configured: false,
      category: "Education",
    },
    {
      id: "zoom",
      name: "Zoom",
      description: "Schedule and manage virtual classes",
      icon: "🎥",
      enabled: false,
      configured: false,
      category: "Education",
    },
  ];

  const categories = Array.from(new Set(integrations.map((i) => i.category)));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Payment Gateway Settings Section */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CreditCardIcon sx={{ height: 20, width: 20 }} />
                Payment Gateways
              </CardTitle>
              <CardDescription>
                Configure M-Pesa and Stripe for online payments
              </CardDescription>
            </div>
            <Button 
              variant="outline" 
              onClick={() => setShowPaymentSettings(!showPaymentSettings)}
            >
              {showPaymentSettings ? "Hide" : "Configure"}
            </Button>
          </Box>
        </CardHeader>
      </Card>

      {showPaymentSettings && <PaymentGatewaySettings />}

      {/* Other Integrations */}
      {categories.map((category) => (
        <Box key={category} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>{category}</Box>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
            {integrations
              .filter((i) => i.category === category)
              .map((integration) => (
                <Card key={integration.id}>
                  <CardHeader>
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Box sx={{ fontSize: '1.875rem' }}>{integration.icon}</Box>
                        <div>
                          <CardTitle sx={{ fontSize: '1rem' }}>{integration.name}</CardTitle>
                          <CardDescription sx={{ fontSize: '0.875rem' }}>
                            {integration.description}
                          </CardDescription>
                        </div>
                      </Box>
                      <Badge
                        variant={integration.configured ? "default" : "secondary"}
                      >
                        {integration.configured ? (
                          <CheckIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                        ) : (
                          <CloseIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                        )}
                        {integration.configured ? "Active" : "Inactive"}
                      </Badge>
                    </Box>
                  </CardHeader>
                  <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Label htmlFor={`${integration.id}-toggle`}>Enable Integration</Label>
                      <Switch
                        id={`${integration.id}-toggle`}
                        checked={integration.enabled}
                        disabled={!integration.configured}
                      />
                    </Box>
                    <Button
                      variant="outline"
                      size="sm"
                      sx={{ width: '100%' }}
                    >
                      <SettingsIcon sx={{ mr: 1, height: 16, width: 16 }} />
                      Configure
                    </Button>
                  </CardContent>
                </Card>
              ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
}