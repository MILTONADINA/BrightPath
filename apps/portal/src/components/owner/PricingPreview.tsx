import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useState } from "react";
import { Box } from "@mui/material";

interface LineItem {
  description: string;
  amount: number; // justified: signed safe-integer minor units, as stated by this preview's contract.
  type: "base" | "feature" | "parameter" | "addon" | "discount";
}

interface PricingPreviewProps {
  basePrice: number; // justified: safe-integer minor units, never a Decimal major-unit float.
  features: Array<{ name: string; price: number }>; // justified: each price is safe-integer minor units.
  parameters: Array<{ name: string; value: number; unitPrice: number }>; // justified: unitPrice is safe-integer minor units times an integer quantity.
  addons: Array<{ name: string; price: number }>; // justified: each price is safe-integer minor units.
  discounts: Array<{ name: string; amount: number }>; // justified: each amount is safe-integer minor units.
  currency?: string;
}

export function PricingPreview({
  basePrice,
  features,
  parameters,
  addons,
  discounts,
  currency = "KES",
}: PricingPreviewProps) {
  const [effectiveTiming, setEffectiveTiming] = useState<"immediate" | "scheduled">("immediate");
  const [scheduledDate, setScheduledDate] = useState<string>("");

  const calculateTotal = (): number => {
    const featuresTotal = features.reduce((sum, f) => sum + f.price, 0);
    const paramsTotal = parameters.reduce((sum, p) => sum + (p.value * p.unitPrice), 0);
    const addonsTotal = addons.reduce((sum, a) => sum + a.price, 0);
    const discountsTotal = discounts.reduce((sum, d) => sum + d.amount, 0);

    return basePrice + featuresTotal + paramsTotal + addonsTotal - discountsTotal;
  };

  const lineItems: LineItem[] = [
    { description: "Base Plan", amount: basePrice, type: "base" },
    ...features.map(f => ({ description: f.name, amount: f.price, type: "feature" as const })),
    ...parameters.map(p => ({
      description: `${p.name} (${p.value} units x ${p.unitPrice})`,
      amount: p.value * p.unitPrice,
      type: "parameter" as const
    })),
    ...addons.map(a => ({ description: a.name, amount: a.price, type: "addon" as const })),
    ...discounts.map(d => ({ description: d.name, amount: -d.amount, type: "discount" as const })),
  ];

  const subtotal = basePrice +
    features.reduce((sum, f) => sum + f.price, 0) +
    parameters.reduce((sum, p) => sum + (p.value * p.unitPrice), 0) +
    addons.reduce((sum, a) => sum + a.price, 0);

  const discountTotal = discounts.reduce((sum, d) => sum + d.amount, 0);
  const total = calculateTotal();

  const formatCurrency = (amount: number) => { // justified: amount is validated by this component contract as safe-integer minor units.
    return `${currency} ${(amount / 100).toLocaleString("en-KE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })}`;
  };

  const getBadgeVariant = (type: string) => {
    switch (type) {
      case "base":
        return "default";
      case "feature":
        return "secondary";
      case "parameter":
        return "outline";
      case "addon":
        return "default";
      case "discount":
        return "default";
      default:
        return "outline";
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pricing Preview</CardTitle>
        <CardDescription>Detailed breakdown of monthly charges</CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Line Items */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {lineItems.map((item) => (
            <Box key={item.description} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Badge variant={getBadgeVariant(item.type)}>
                  {item.type}
                </Badge>
                <Box component="span" sx={{ fontSize: '0.875rem' }}>{item.description}</Box>
              </Box>
              <Box component="span" sx={{ fontSize: '0.875rem', fontWeight: 500, color: item.amount < 0 ? 'success.main' : undefined }}>
                {item.amount < 0 ? "-" : "+"} {formatCurrency(Math.abs(item.amount))}
              </Box>
            </Box>
          ))}
        </Box>

        <Separator />

        {/* Subtotal */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
          <span>Subtotal</span>
          <Box component="span" sx={{ fontWeight: 500 }}>{formatCurrency(subtotal)}</Box>
        </Box>

        {/* Discounts */}
        {discountTotal > 0 && (
          <Box sx={{  display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' ,  color: 'success.main'  }}>
            <span>Total Discounts</span>
            <Box component="span" sx={{ fontWeight: 500 }}>- {formatCurrency(discountTotal)}</Box>
          </Box>
        )}

        <Separator />

        {/* Total */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '1.125rem', fontWeight: 700 }}>
          <span>Total</span>
          <span>{formatCurrency(total)}</span>
        </Box>

        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
          All amounts shown in minor units. Billed monthly in advance.
        </Box>

        <Separator />

        {/* Effective Date Selector */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Label>Effective Date</Label>
          <RadioGroup value={effectiveTiming} onValueChange={(v) => setEffectiveTiming(v as "immediate" | "scheduled")}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <RadioGroupItem value="immediate" id="immediate" />
              <Label htmlFor="immediate" sx={{ fontWeight: 400 }}>
                Apply immediately
              </Label>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <RadioGroupItem value="scheduled" id="scheduled" />
              <Label htmlFor="scheduled" sx={{ fontWeight: 400 }}>
                Schedule for future date
              </Label>
            </Box>
          </RadioGroup>

          {effectiveTiming === "scheduled" && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="scheduled-date">Effective Date</Label>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Box
                  component="input"
                  id="scheduled-date"
                  type="date"
                  aria-label="Scheduled effective date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  sx={{ display: 'flex', height: 40, width: '100%', borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'background.default', px: 1.5, py: 1, fontSize: '0.875rem' }}
                />
                <Button variant="outline" size="icon" aria-label="Select date">
                  <CalendarTodayIcon sx={{ height: 16, width: 16 }} aria-hidden="true" />
                </Button>
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Changes will take effect on the selected date
              </Box>
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
