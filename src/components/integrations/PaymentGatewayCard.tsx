import { useState, useEffect } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import RefreshIcon from "@mui/icons-material/Refresh";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Database } from "@/integrations/supabase/types";

type PaymentGatewayRow = Database["public"]["Tables"]["payment_gateways"]["Row"];
type PaymentGatewayInsert = Database["public"]["Tables"]["payment_gateways"]["Insert"];
type PaymentGatewayUpdate = Database["public"]["Tables"]["payment_gateways"]["Update"];

interface PaymentGateway {
  key: string;
  name: string;
  type: string;
  features: string[];
  supported: boolean;
  setup_url?: string;
  banks?: string[];
}

interface PaymentGatewayCardProps {
  gateway: PaymentGateway;
  countryCode: string;
}

export function PaymentGatewayCard({ gateway, countryCode: _countryCode }: PaymentGatewayCardProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [isConfiguring, setIsConfiguring] = useState(false);

  // Fetch existing settings
  const { data: settings } = useQuery<PaymentGatewayRow | null>({
    queryKey: ["payment-gateway", profile?.tenant_id, gateway.key],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const { data, error } = await supabase
        .from("payment_gateways")
        .select("id, tenant_id, provider, config, is_active, is_test_mode, created_at, updated_at")
        .eq("tenant_id", profile.tenant_id)
        .eq("provider", gateway.key)
        .maybeSingle();

      if (error && error.code !== "PGRST116") throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });

  useEffect(() => {
    if (settings?.config) {
      setFormData(settings.config as Record<string, unknown>);
    }
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: async (data: { config: Record<string, unknown>; is_enabled: boolean }) => {
      if (!profile?.tenant_id) throw new Error("No tenant ID");

      if (settings?.id) {
        const updatePayload: PaymentGatewayUpdate = {
          config: data.config as Database["public"]["Tables"]["payment_gateways"]["Row"]["config"],
          is_active: data.is_enabled,
          is_test_mode: (data.config.is_sandbox as boolean) ?? true,
        };

        const { error } = await supabase
          .from("payment_gateways")
          .update(updatePayload)
          .eq("id", settings.id);
        if (error) throw error;
      } else {
        const insertPayload: PaymentGatewayInsert = {
          tenant_id: profile.tenant_id,
          provider: gateway.key,
          config: data.config as Database["public"]["Tables"]["payment_gateways"]["Row"]["config"],
          is_active: data.is_enabled,
          is_test_mode: (data.config.is_sandbox as boolean) ?? true,
        };

        const { error } = await supabase
          .from("payment_gateways")
          .insert(insertPayload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payment-gateway"] });
      toast.success(`${gateway.name} settings saved successfully`);
      setIsConfiguring(false);
    },
    onError: (error: Error) => {
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });

  const handleToggle = async (enabled: boolean) => {
    await saveMutation.mutateAsync({ config: formData, is_enabled: enabled });
  };

  const handleSave = () => {
    saveMutation.mutate({ config: formData, is_enabled: settings?.is_active ?? false });
  };

  const isConfigured = gateway.key === 'bank_transfer' || Object.keys(formData).length > 0;

  const renderConfigFields = () => {
    if (gateway.key === 'bank_transfer') {
      return (
        <div className="space-y-4">
          <Alert>
            <ErrorIcon className="h-4 w-4" />
            <AlertDescription>
              Bank transfer payments are manually verified. Staff will need to verify bank receipts uploaded by payers.
            </AlertDescription>
          </Alert>
          <div className="rounded-lg bg-muted p-4">
            <p className="font-medium mb-2">Supported Banks:</p>
            <ul className="grid grid-cols-2 gap-1 text-sm text-muted-foreground">
              {gateway.banks?.map(bank => (
                <li key={bank}>• {bank}</li>
              ))}
            </ul>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4">
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertDescription>
            Configuration for {gateway.name}. {gateway.setup_url && (
              <>
                Get credentials from{" "}
                <a href={gateway.setup_url} target="_blank" rel="noopener noreferrer" className="underline inline-flex items-center gap-1">
                  their dashboard <OpenInNewIcon className="h-3 w-3" />
                </a>
              </>
            )}
          </AlertDescription>
        </Alert>

        <div className="space-y-2">
          <Label>API Key</Label>
          <Input
            type="password"
            value={(formData.api_key as string) || ""}
            onChange={(e) => setFormData({ ...formData, api_key: e.target.value })}
            placeholder="Enter API key"
          />
        </div>

        <div className="space-y-2">
          <Label>API Secret</Label>
          <Input
            type="password"
            value={(formData.api_secret as string) || ""}
            onChange={(e) => setFormData({ ...formData, api_secret: e.target.value })}
            placeholder="Enter API secret"
          />
        </div>

        <div className="flex items-center space-x-2">
          <Switch
            checked={(formData.is_sandbox as boolean) ?? true}
            onCheckedChange={(checked) => setFormData({ ...formData, is_sandbox: checked })}
          />
          <Label>Use Sandbox (Test Mode)</Label>
        </div>
      </div>
    );
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>{gateway.name}</CardTitle>
            <CardDescription className="capitalize">{gateway.type.replace('_', ' ')}</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            {isConfigured ? (
              <Badge variant="default" className="gap-1">
                <CheckCircleIcon className="h-3 w-3" />
                Configured
              </Badge>
            ) : (
              <Badge variant="secondary" className="gap-1">
                <ErrorIcon className="h-3 w-3" />
                Not Configured
              </Badge>
            )}
            {gateway.key !== 'bank_transfer' && (
              <Switch
                checked={settings?.is_active ?? false}
                onCheckedChange={handleToggle}
                disabled={!isConfigured || saveMutation.isPending}
              />
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {settings === undefined ? (
          <div className="text-center py-8">
            <RefreshIcon className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
          </div>
        ) : (
          <>
            {!isConfiguring && gateway.key !== 'bank_transfer' ? (
              <Button variant="outline" onClick={() => setIsConfiguring(true)} className="w-full">
                {settings?.id ? "Update Configuration" : "Configure Gateway"}
              </Button>
            ) : (
              <>
                {renderConfigFields()}
                {gateway.key !== 'bank_transfer' && (
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setIsConfiguring(false)}
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleSave}
                      disabled={saveMutation.isPending}
                      className="flex-1"
                    >
                      {saveMutation.isPending ? "Saving..." : "Save"}
                    </Button>
                  </div>
                )}
              </>
            )}

            <div className="rounded-lg bg-muted p-4 text-sm">
              <p className="font-medium mb-2">Features:</p>
              <ul className="space-y-1 text-muted-foreground">
                {gateway.features.map(feature => (
                  <li key={feature} className="capitalize">• {feature.replace('_', ' ')}</li>
                ))}
              </ul>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
