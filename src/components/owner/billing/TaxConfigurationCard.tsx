import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CalculateIcon from "@mui/icons-material/Calculate";
import SaveIcon from "@mui/icons-material/Save";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useState } from "react";
import { toast } from "sonner";

export function TaxConfigurationCard() {
  const [taxSettings, setTaxSettings] = useState({
    enabled: true,
    type: "vat",
    rate: 16,
    includedInPrice: false,
    taxNumber: "",
    displayOnInvoice: true,
  });

  const handleSave = () => {
    // In production, save to database
    toast.success("Tax configuration saved successfully");
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Tax Configuration</CardTitle>
            <CardDescription>Configure tax settings for subscription invoices</CardDescription>
          </div>
          <CalculateIcon className="h-5 w-5 text-muted-foreground" />
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label>Enable Tax</Label>
            <div className="text-sm text-muted-foreground">
              Apply tax to subscription invoices
            </div>
          </div>
          <Switch
            checked={taxSettings.enabled}
            onCheckedChange={(checked) =>
              setTaxSettings({ ...taxSettings, enabled: checked })
            }
          />
        </div>

        {taxSettings.enabled && (
          <>
            <div className="space-y-2">
              <Label>Tax Type</Label>
              <Select
                value={taxSettings.type}
                onValueChange={(value) => setTaxSettings({ ...taxSettings, type: value })}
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
            </div>

            <div className="space-y-2">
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
              <div className="text-xs text-muted-foreground">
                Current rate: {taxSettings.rate}%
              </div>
            </div>

            <div className="space-y-2">
              <Label>Tax Registration Number</Label>
              <Input
                value={taxSettings.taxNumber}
                onChange={(e) =>
                  setTaxSettings({ ...taxSettings, taxNumber: e.target.value })
                }
                placeholder="KRA PIN or Tax ID"
              />
              <div className="text-xs text-muted-foreground">
                This will be displayed on invoices
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Tax Included in Price</Label>
                <div className="text-sm text-muted-foreground">
                  Price already includes tax
                </div>
              </div>
              <Switch
                checked={taxSettings.includedInPrice}
                onCheckedChange={(checked) =>
                  setTaxSettings({ ...taxSettings, includedInPrice: checked })
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Display on Invoice</Label>
                <div className="text-sm text-muted-foreground">
                  Show tax breakdown on invoices
                </div>
              </div>
              <Switch
                checked={taxSettings.displayOnInvoice}
                onCheckedChange={(checked) =>
                  setTaxSettings({ ...taxSettings, displayOnInvoice: checked })
                }
              />
            </div>

            <div className="p-4 bg-muted rounded-lg">
              <div className="text-sm font-medium mb-2">Example Calculation</div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal:</span>
                  <span>KES 10,000.00</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax ({taxSettings.rate}%):</span>
                  <span>KES {(10000 * taxSettings.rate / 100).toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-medium pt-1 border-t">
                  <span>Total:</span>
                  <span>KES {(10000 + (10000 * taxSettings.rate / 100)).toFixed(2)}</span>
                </div>
              </div>
            </div>
          </>
        )}

        <Button onClick={handleSave} className="w-full">
          <SaveIcon className="mr-2 h-4 w-4" />
          Save Tax Configuration
        </Button>
      </CardContent>
    </Card>
  );
}
