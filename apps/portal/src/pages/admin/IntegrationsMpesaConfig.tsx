/**
 * M-Pesa Configuration Card
 * Extracted from Integrations.tsx
 */

import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import React from "react";

export interface MpesaFormState {
  shortcode: string;
  consumer_key: string;
  consumer_secret: string;
  passkey: string;
  is_sandbox: boolean;
  is_enabled: boolean;
}

interface MpesaConfigCardProps {
  configRef: React.RefObject<HTMLDivElement | null>;
  mpesaForm: MpesaFormState;
  onFormChange: (form: MpesaFormState) => void;
  /**
   * True when the backend already holds this tenant's credentials. Secrets are
   * write-only (never returned), so the secret inputs are ALWAYS blank for a
   * configured tenant — gating controls on them locked live tenants out of
   * their own enable switch and connection test.
   */
  isConfigured?: boolean;
  isLoading: boolean;
  isTestingConnection: boolean;
  isSaving: boolean;
  onTestConnection: () => void;
  onSaveConfiguration: () => void;
}

export function MpesaConfigCard({
  configRef,
  mpesaForm,
  onFormChange,
  isConfigured = false,
  isLoading,
  isTestingConnection,
  isSaving,
  onTestConnection,
  onSaveConfiguration,
}: MpesaConfigCardProps) {
  // Credentials the backend can actually charge with: either already stored
  // server-side, or fully typed in right now (first-time setup).
  const hasChargeableCredentials =
    isConfigured ||
    !!(mpesaForm.shortcode && mpesaForm.consumer_key && mpesaForm.consumer_secret && mpesaForm.passkey);
  const canTestConnection =
    isConfigured || !!(mpesaForm.shortcode && mpesaForm.consumer_key && mpesaForm.consumer_secret);

  return (
    <Card ref={configRef}>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AttachMoneyIcon sx={{ height: 20, width: 20 }} />
          M-Pesa Configuration
        </CardTitle>
        <CardDescription>
          Configure your M-Pesa integration for fee collection
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
            <LoadingSpinner />
          </Box>
        ) : (
          <>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="shortcode">Paybill/Till Number *</Label>
                <Input
                  id="shortcode"
                  value={mpesaForm.shortcode}
                  onChange={(e) => onFormChange({ ...mpesaForm, shortcode: e.target.value })}
                  placeholder="Enter shortcode (e.g., 174379)"
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="consumer-key">Consumer Key *</Label>
                <Input
                  id="consumer-key"
                  type="password"
                  value={mpesaForm.consumer_key}
                  onChange={(e) => onFormChange({ ...mpesaForm, consumer_key: e.target.value })}
                  placeholder="••••••••"
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="consumer-secret">Consumer Secret *</Label>
                <Input
                  id="consumer-secret"
                  type="password"
                  value={mpesaForm.consumer_secret}
                  onChange={(e) => onFormChange({ ...mpesaForm, consumer_secret: e.target.value })}
                  placeholder="••••••••"
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="passkey">Passkey *</Label>
                <Input
                  id="passkey"
                  type="password"
                  value={mpesaForm.passkey}
                  onChange={(e) => onFormChange({ ...mpesaForm, passkey: e.target.value })}
                  placeholder="••••••••"
                />
              </Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Use Sandbox (Test Mode)</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Enable for testing with M-Pesa sandbox</Box>
              </Box>
              <Switch
                checked={mpesaForm.is_sandbox}
                onCheckedChange={(checked) => onFormChange({ ...mpesaForm, is_sandbox: checked })}
              />
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pt: 1 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Enable M-Pesa Payments</Label>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Accept payments via M-Pesa</Box>
              </Box>
              <Switch
                checked={mpesaForm.is_enabled}
                onCheckedChange={(checked) => onFormChange({ ...mpesaForm, is_enabled: checked })}
                disabled={!hasChargeableCredentials}
              />
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button onClick={onTestConnection} disabled={isTestingConnection || !canTestConnection}>
                {isTestingConnection ? "Testing..." : "Test Connection"}
              </Button>
              <Button
                variant="outline"
                onClick={onSaveConfiguration}
                disabled={isSaving}
              >
                {isSaving ? "Saving..." : "Save Configuration"}
              </Button>
            </Box>
          </>
        )}
      </CardContent>
    </Card>
  );
}
