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

const DEFAULT_TAX_CONFIG: TaxConfig = {
  enabled: true,
  type: "vat",
  rate: 16,
  includedInPrice: false,
  taxNumber: "",
  displayOnInvoice: true,
};

export function TaxConfigurationCard() {
  const queryClient = useQueryClient();
  const [taxSettings, setTaxSettings] = useState<TaxConfig>(DEFAULT_TAX_CONFIG);

  const { data, isLoading } = useQuery({
    queryKey: ["owner", "tax-config"],
    queryFn: fetchTaxConfig,
  });

  useEffect(() => {
    if (data) setTaxSettings(data);
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: () => saveTaxConfig(taxSettings),
    onSuccess: (saved) => {
      queryClient.setQueryData(["owner", "tax-config"], saved);
      toast.success("Tax configuration saved successfully");
    },
    onError: () => {
      toast.error("Failed to save tax configuration");
    },
  });

  const handleSave = () => {
    saveMutation.mutate();
  };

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
                  setTaxSettings({ ...taxSettings, rate: parseFloat(e.target.value) })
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
                  <span>KES 10,000.00</span>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Box component="span" sx={{ color: 'text.secondary' }}>Tax ({taxSettings.rate}%):</Box>
                  <span>KES {(10000 * taxSettings.rate / 100).toFixed(2)}</span>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontWeight: 500, pt: 0.5, borderTop: 1, borderColor: 'divider' }}>
                  <span>Total:</span>
                  <span>KES {(10000 + (10000 * taxSettings.rate / 100)).toFixed(2)}</span>
                </Box>
              </Box>
            </Box>
          </>
        )}

        <Button
          onClick={handleSave}
          disabled={isLoading || saveMutation.isPending}
          sx={{ width: '100%' }}
        >
          <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
          {saveMutation.isPending ? 'Saving...' : 'Save Tax Configuration'}
        </Button>
      </CardContent>
    </Card>
  );
}
