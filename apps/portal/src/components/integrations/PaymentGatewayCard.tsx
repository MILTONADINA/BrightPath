import { useState, useEffect } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import RefreshIcon from "@mui/icons-material/Refresh";
import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchPaymentGateway, upsertPaymentGateway, type PaymentGatewaySettings } from "@/lib/api/settings";
import { SafeExternalLink } from '@/components/common/SafeExternalLink';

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

  // Fetch existing settings (safe view — secrets are never returned).
  const { data: settings } = useQuery<PaymentGatewaySettings | null>({
    queryKey: ["payment-gateway", profile?.tenant_id, gateway.key],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return await fetchPaymentGateway(gateway.key);
    },
    enabled: !!profile?.tenant_id,
  });

  // Secrets are write-only and never returned, so the form starts empty on each
  // load — re-entering a secret overwrites it; leaving it blank preserves the
  // stored value server-side. Only the non-secret sandbox flag is seeded.
  useEffect(() => {
    if (settings && typeof settings.is_sandbox === "boolean") {
      setFormData((prev) => ({ ...prev, is_sandbox: settings.is_sandbox }));
    }
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: async (data: { config: Record<string, unknown>; is_enabled: boolean }) => {
      if (!profile?.tenant_id) throw new Error("No tenant ID");
      const { is_sandbox, ...config } = data.config;
      // tenant_id is NEVER sent — the backend derives it from the JWT.
      await upsertPaymentGateway(gateway.key, {
        config,
        is_enabled: data.is_enabled,
        is_sandbox: (is_sandbox as boolean) ?? true,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["payment-gateway"] });
      toast.success(`${gateway.name} settings saved successfully`);
      setIsConfiguring(false);
    },
    onError: (error: Error) => {
      toast.error(`Failed to save settings: ${error.message}`);
    },
  });

  const handleToggle = (enabled: boolean) => {
    saveMutation.mutate({ config: formData, is_enabled: enabled });
  };

  const handleSave = () => {
    saveMutation.mutate({ config: formData, is_enabled: settings?.is_enabled ?? false });
  };

  const isConfigured =
    gateway.key === 'bank_transfer' ||
    (settings?.is_configured ?? false) ||
    Object.keys(formData).some((k) => k !== 'is_sandbox');

  const renderConfigFields = () => {
    if (gateway.key === 'bank_transfer') {
      return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Alert>
            <ErrorIcon sx={{ height: '1rem', width: '1rem' }} />
            <AlertDescription>
              Bank transfer payments are manually verified. Staff will need to verify bank receipts uploaded by payers.
            </AlertDescription>
          </Alert>
          <Box sx={{ borderRadius: '8px', bgcolor: 'action.hover', p: 2 }}>
            <Box component="p" sx={{ fontWeight: 500, mb: 1 }}>Supported Banks:</Box>
            <Box component="ul" sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 0.5, fontSize: '0.875rem', color: 'text.secondary' }}>
              {gateway.banks?.map(bank => (
                <li key={bank}>{bank}</li>
              ))}
            </Box>
          </Box>
        </Box>
      );
    }

    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Alert>
          <ErrorIcon sx={{ height: '1rem', width: '1rem' }} />
          <AlertDescription>
            Configuration for {gateway.name}. {gateway.setup_url && (
              <>
                Get credentials from{" "}
                <SafeExternalLink href={gateway.setup_url} target="_blank" sx={{ textDecoration: 'underline', display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
                  their dashboard <OpenInNewIcon sx={{ height: '0.75rem', width: '0.75rem' }} />
                </SafeExternalLink>
              </>
            )}
          </AlertDescription>
        </Alert>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>API Key</Label>
          <Input
            type="password"
            value={(formData.api_key as string) || ""}
            onChange={(e) => setFormData({ ...formData, api_key: e.target.value })}
            placeholder="Enter API key"
          />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>API Secret</Label>
          <Input
            type="password"
            value={(formData.api_secret as string) || ""}
            onChange={(e) => setFormData({ ...formData, api_secret: e.target.value })}
            placeholder="Enter API secret"
          />
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Switch
            checked={(formData.is_sandbox as boolean) ?? true}
            onCheckedChange={(checked) => setFormData({ ...formData, is_sandbox: checked })}
          />
          <Label>Use Sandbox (Test Mode)</Label>
        </Box>
      </Box>
    );
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <CardTitle>{gateway.name}</CardTitle>
            <CardDescription sx={{ textTransform: 'capitalize' }}>{gateway.type.replace(/_/g, ' ')}</CardDescription>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {isConfigured ? (
              <Badge variant="default" sx={{ gap: 0.5 }}>
                <CheckCircleIcon sx={{ height: '0.75rem', width: '0.75rem' }} />
                Configured
              </Badge>
            ) : (
              <Badge variant="secondary" sx={{ gap: 0.5 }}>
                <ErrorIcon sx={{ height: '0.75rem', width: '0.75rem' }} />
                Not Configured
              </Badge>
            )}
            {gateway.key !== 'bank_transfer' && (
              <Switch
                checked={settings?.is_enabled ?? false}
                onCheckedChange={(e) => handleToggle(e)}
                disabled={!isConfigured || saveMutation.isPending}
              />
            )}
          </Box>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {settings === undefined ? (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <RefreshIcon sx={{  height: '1.5rem', width: '1.5rem', mx: 'auto', color: 'text.secondary' ,  animation: 'spin 1s linear infinite'  }} />
          </Box>
        ) : (
          <>
            {!isConfiguring && gateway.key !== 'bank_transfer' ? (
              <Button variant="outline" onClick={() => setIsConfiguring(true)} sx={{ width: '100%' }}>
                {settings?.is_configured ? "Update Configuration" : "Configure Gateway"}
              </Button>
            ) : (
              <>
                {renderConfigFields()}
                {gateway.key !== 'bank_transfer' && (
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button
                      variant="outline"
                      onClick={() => setIsConfiguring(false)}
                      sx={{ flex: 1 }}
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleSave}
                      disabled={saveMutation.isPending}
                      sx={{ flex: 1 }}
                    >
                      {saveMutation.isPending ? "Saving..." : "Save"}
                    </Button>
                  </Box>
                )}
              </>
            )}

            <Box sx={{ borderRadius: '8px', bgcolor: 'action.hover', p: 2, fontSize: '0.875rem' }}>
              <Box component="p" sx={{ fontWeight: 500, mb: 1 }}>Features:</Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, color: 'text.secondary' }}>
                {gateway.features.map(feature => (
                  <Box component="li" key={feature} sx={{ textTransform: 'capitalize' }}>{feature.replace(/_/g, ' ')}</Box>
                ))}
              </Box>
            </Box>
          </>
        )}
      </CardContent>
    </Card>
  );
}
