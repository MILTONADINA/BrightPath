/**
 * Integrations
 * Configure M-Pesa, WhatsApp, SMS, Email, SSO
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/PageHeader";
import { FeatureGate } from "@/components/ui/FeatureGate";
import { Smartphone, MessageSquare, Mail, Key, DollarSign, CheckCircle, XCircle } from "lucide-react";

export default function Integrations() {
  const integrations = [
    {
      id: 'mpesa',
      name: 'M-Pesa',
      description: 'Accept fee payments via M-Pesa',
      icon: Smartphone,
      status: 'inactive',
      color: 'text-green-600',
    },
    {
      id: 'whatsapp',
      name: 'WhatsApp Business',
      description: 'Send messages via WhatsApp',
      icon: MessageSquare,
      status: 'inactive',
      color: 'text-green-600',
    },
    {
      id: 'sms',
      name: 'SMS Gateway',
      description: 'Send SMS notifications',
      icon: Smartphone,
      status: 'inactive',
      color: 'text-blue-600',
    },
    {
      id: 'email',
      name: 'Email Service',
      description: 'Send email notifications',
      icon: Mail,
      status: 'active',
      color: 'text-purple-600',
    },
    {
      id: 'sso',
      name: 'Single Sign-On',
      description: 'Enable SSO authentication',
      icon: Key,
      status: 'inactive',
      color: 'text-orange-600',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Integrations"
        description="Configure payment rails, messaging, and authentication"
      />

      {/* Integration Cards */}
      <div className="grid gap-6 md:grid-cols-2">
        {integrations.map((integration) => {
          const Icon = integration.icon;
          const isActive = integration.status === 'active';

          return (
            <Card key={integration.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg bg-accent/50 ${integration.color}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">{integration.name}</CardTitle>
                      <CardDescription>{integration.description}</CardDescription>
                    </div>
                  </div>
                  <Badge variant={isActive ? 'default' : 'outline'}>
                    {isActive ? (
                      <>
                        <CheckCircle className="h-3 w-3 mr-1" />
                        Active
                      </>
                    ) : (
                      <>
                        <XCircle className="h-3 w-3 mr-1" />
                        Inactive
                      </>
                    )}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <Button variant={isActive ? 'outline' : 'default'} className="w-full">
                  {isActive ? 'Configure' : 'Set Up'}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* M-Pesa Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5" />
            M-Pesa Configuration
          </CardTitle>
          <CardDescription>
            Configure your M-Pesa integration for fee collection
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="shortcode">Paybill/Till Number</Label>
              <Input id="shortcode" placeholder="Enter shortcode" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="consumer-key">Consumer Key</Label>
              <Input id="consumer-key" type="password" placeholder="••••••••" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="consumer-secret">Consumer Secret</Label>
              <Input id="consumer-secret" type="password" placeholder="••••••••" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="passkey">Passkey</Label>
              <Input id="passkey" type="password" placeholder="••••••••" />
            </div>
          </div>
          <div className="flex items-center justify-between pt-4">
            <div className="space-y-0.5">
              <Label>Enable M-Pesa Payments</Label>
              <p className="text-sm text-muted-foreground">Accept payments via M-Pesa</p>
            </div>
            <Switch />
          </div>
          <div className="flex gap-2">
            <Button>Test Connection</Button>
            <Button variant="outline">Save Configuration</Button>
          </div>
        </CardContent>
      </Card>

      {/* API Keys */}
      <FeatureGate featureKey="api_access">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Key className="h-5 w-5" />
              API Keys
            </CardTitle>
            <CardDescription>
              Manage API keys for external integrations
            </CardDescription>
          </CardHeader>
          <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div>
                <h4 className="font-medium">Production API Key</h4>
                <p className="text-sm text-muted-foreground font-mono">sk_live_•••••••••••••••••</p>
              </div>
              <Button variant="outline" size="sm">Regenerate</Button>
            </div>
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div>
                <h4 className="font-medium">Test API Key</h4>
                <p className="text-sm text-muted-foreground font-mono">sk_test_•••••••••••••••••</p>
              </div>
              <Button variant="outline" size="sm">Regenerate</Button>
            </div>
          </div>
        </CardContent>
      </Card>
      </FeatureGate>
    </div>
  );
}
