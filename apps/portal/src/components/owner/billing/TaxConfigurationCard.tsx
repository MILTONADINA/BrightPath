import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CalculateIcon from "@mui/icons-material/Calculate";
import SaveIcon from "@mui/icons-material/Save";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Box } from "@mui/material";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchTaxConfig, saveTaxConfig, type TaxConfig } from "@/lib/api/owner";
import { formatCurrency } from "@/lib/utils";
import { SUBSCRIPTION_LEDGER_CURRENCY } from "@/lib/platform-billing";

/**
 * INV-MONEY-005: an absent, unreadable or never-configured tax configuration
 * resolves to NO tax. It must NEVER fall back to a jurisdiction-specific
 * default — this card used to seed Kenyan VAT at 16%, display it as the
 * tenant's current setting, and (because Save stayed enabled) let a Ghanaian
 * or Nigerian owner POST it as their own choice on a failed read. The backend
 * default was already corrected: organization-tax-config.helper.ts
 * `DEFAULT_TAX_CONFIG = { enabled: false, rate: 0, ... }` — "absence is not
 * consent to a statutory charge."
 */
const NO_TAX_CONFIG: TaxConfig = {
  enabled: false,
  type: "vat",
  rate: 0,
  includedInPrice: false,
  taxNumber: "",
  displayOnInvoice: true,
};

export function TaxConfigurationCard() {
  const queryClient = useQueryClient();
  const [taxSettings, setTaxSettings] = useState<TaxConfig>(NO_TAX_CONFIG);
  const [configHydrated, setConfigHydrated] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["owner", "tax-config"],
    queryFn: fetchTaxConfig,
  });

  useEffect(() => {
    if (!data) return;
    setTaxSettings(data);
    setConfigHydrated(true);
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: (settings: TaxConfig) => saveTaxConfig(settings),
    onSuccess: (saved) => {
      queryClient.setQueryData(["owner", "tax-config"], saved);
      toast.success("Tax configuration saved successfully");
    },
    onError: () => {
      toast.error("Failed to save tax configuration");
    },
  });

  // The stored configuration is unknown until the read succeeds. Saving then
  // would not "keep the current settings" — it would CREATE them from whatever
  // this editor happens to be showing.
  // A successful query and the effect that copies it into the editable draft
  // are separate renders. Enabling Save from `data !== undefined` alone opens
  // a one-render race where a fast click persists NO_TAX_CONFIG before the
  // tenant's fetched values reach `taxSettings`. Only the hydration marker may
  // unlock the write path; later operator edits intentionally do not clear it.
  const configUnread = isError || !configHydrated;

  const handleSave = () => {
    if (configUnread) {
      toast.error(
        "Could not load this organisation's tax configuration — nothing was saved. Reload before changing tax settings.",
      );
      return;
    }
    // Pass the click-time snapshot as the mutation variable. React Query may
    // retain an earlier observer callback while the query hydration rerenders;
    // closing over `taxSettings` here could therefore submit NO_TAX_CONFIG even
    // though the card already displayed the fetched configuration.
    saveMutation.mutate(taxSettings);
  };

  // The example models a subscription invoice in the canonical USD ledger.
  const exampleSubtotal = 10000;
  const exampleTax = exampleSubtotal * taxSettings.rate / 100;

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>Tax Configuration</CardTitle>
            <CardDescription>Configure tax settings for subscription invoices</CardDescription>
          </div>
          <CalculateIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
        </Box>
      </CardHeader>

      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            <Label>Enable Tax</Label>
            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Apply tax to subscription invoices
            </Box>
          </Box>
          <Switch
            checked={taxSettings.enabled}
            onCheckedChange={(checked) =>
              setTaxSettings({ ...taxSettings, enabled: checked })
            }
          />
        </Box>

        {taxSettings.enabled && (
          <>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Tax Type</Label>
              <Select
                value={taxSettings.type}
                onValueChange={(value) =>
                  setTaxSettings({ ...taxSettings, type: value as TaxConfig["type"] })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="vat">VAT (Value Added Tax)</SelectItem>
                  <SelectItem value="sales">Sales Tax</SelectItem>
                  <SelectItem value="gst">GST (Goods and Services Tax)</SelectItem>
                  <SelectItem value="custom">Custom Tax</SelectItem>
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Tax Rate (%)</Label>
              <Input
                type="number"
                value={taxSettings.rate}
                onChange={(e) =>
                  setTaxSettings({
                    ...taxSettings,
                    rate: Number(e.target.value), // justified: dimensionless percentage bounded by this 0..100 input, never money.
                  })
                }
                min="0"
                max="100"
                step="0.01"
              />
              <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Current rate: {taxSettings.rate}%
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Tax Registration Number</Label>
              <Input
                value={taxSettings.taxNumber}
                onChange={(e) =>
                  setTaxSettings({ ...taxSettings, taxNumber: e.target.value })
                }
                placeholder="KRA PIN or Tax ID"
              />
              <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                This will be displayed on invoices
              </Box>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Tax Included in Price</Label>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Price already includes tax
                </Box>
              </Box>
              <Switch
                checked={taxSettings.includedInPrice}
                onCheckedChange={(checked) =>
                  setTaxSettings({ ...taxSettings, includedInPrice: checked })
                }
              />
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                <Label>Display on Invoice</Label>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Show tax breakdown on invoices
                </Box>
              </Box>
              <Switch
                checked={taxSettings.displayOnInvoice}
                onCheckedChange={(checked) =>
                  setTaxSettings({ ...taxSettings, displayOnInvoice: checked })
                }
              />
            </Box>

            <Box sx={{ p: 2, bgcolor: 'grey.100', borderRadius: 2 }}>
              <Box sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1 }}>Example Calculation</Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, fontSize: '0.875rem' }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Box component="span" sx={{ color: 'text.secondary' }}>Subtotal:</Box>
                  <span>{formatCurrency(exampleSubtotal, SUBSCRIPTION_LEDGER_CURRENCY)}</span>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Box component="span" sx={{ color: 'text.secondary' }}>Tax ({taxSettings.rate}%):</Box>
                  <span>{formatCurrency(exampleTax, SUBSCRIPTION_LEDGER_CURRENCY)}</span>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontWeight: 500, pt: 0.5, borderTop: 1, borderColor: 'divider' }}>
                  <span>Total:</span>
                  <span>{formatCurrency(exampleSubtotal + exampleTax, SUBSCRIPTION_LEDGER_CURRENCY)}</span>
                </Box>
              </Box>
            </Box>
          </>
        )}

        {configUnread && (
          <Box data-testid="tax-config-unread" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
            This organisation&apos;s tax configuration could not be loaded, so the
            values above are not its stored settings. Saving is disabled until the
            read succeeds — BrightPath will not assume a tax rate for you.
          </Box>
        )}

        <Button
          onClick={handleSave}
          disabled={isLoading || saveMutation.isPending || configUnread}
          sx={{ width: '100%' }}
        >
          <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
          {saveMutation.isPending ? 'Saving...' : 'Save Tax Configuration'}
        </Button>
      </CardContent>
    </Card>
  );
}
