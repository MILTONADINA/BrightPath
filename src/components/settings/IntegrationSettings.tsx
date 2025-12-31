import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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
    <div className="space-y-6">
      {/* Payment Gateway Settings Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CreditCardIcon className="h-5 w-5" />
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
          </div>
        </CardHeader>
      </Card>

      {showPaymentSettings && <PaymentGatewaySettings />}

      {/* Other Integrations */}
      {categories.map((category) => (
        <div key={category} className="space-y-4">
          <h3 className="text-lg font-semibold">{category}</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {integrations
              .filter((i) => i.category === category)
              .map((integration) => (
                <Card key={integration.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="text-3xl">{integration.icon}</div>
                        <div>
                          <CardTitle className="text-base">{integration.name}</CardTitle>
                          <CardDescription className="text-sm">
                            {integration.description}
                          </CardDescription>
                        </div>
                      </div>
                      <Badge
                        variant={integration.configured ? "default" : "secondary"}
                      >
                        {integration.configured ? (
                          <CheckIcon className="h-3 w-3 mr-1" />
                        ) : (
                          <CloseIcon className="h-3 w-3 mr-1" />
                        )}
                        {integration.configured ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label htmlFor={`${integration.id}-toggle`}>Enable Integration</Label>
                      <Switch
                        id={`${integration.id}-toggle`}
                        checked={integration.enabled}
                        disabled={!integration.configured}
                      />
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                    >
                      <SettingsIcon className="mr-2 h-4 w-4" />
                      Configure
                    </Button>
                  </CardContent>
                </Card>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}