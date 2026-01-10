import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useState } from "react";

interface LineItem {
  description: string;
  amount: number;
  type: "base" | "feature" | "parameter" | "addon" | "discount";
}

interface PricingPreviewProps {
  basePrice: number;
  features: Array<{ name: string; price: number }>;
  parameters: Array<{ name: string; value: number; unitPrice: number }>;
  addons: Array<{ name: string; price: number }>;
  discounts: Array<{ name: string; amount: number }>;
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
      description: `${p.name} (${p.value} units × ${p.unitPrice})`,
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

  const formatCurrency = (amount: number) => {
    // Amount is in minor units (cents)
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
      <CardContent className="space-y-6">
        {/* Line Items */}
        <div className="space-y-3">
          {lineItems.map((item) => (
            <div key={item.description} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Badge variant={getBadgeVariant(item.type)}>
                  {item.type}
                </Badge>
                <span className="text-sm">{item.description}</span>
              </div>
              <span className={`text-sm font-medium ${item.amount < 0 ? "text-success" : ""}`}>
                {item.amount < 0 ? "−" : "+"} {formatCurrency(Math.abs(item.amount))}
              </span>
            </div>
          ))}
        </div>

        <Separator />

        {/* Subtotal */}
        <div className="flex items-center justify-between text-sm">
          <span>Subtotal</span>
          <span className="font-medium">{formatCurrency(subtotal)}</span>
        </div>

        {/* Discounts */}
        {discountTotal > 0 && (
          <div className="flex items-center justify-between text-sm text-success">
            <span>Total Discounts</span>
            <span className="font-medium">− {formatCurrency(discountTotal)}</span>
          </div>
        )}

        <Separator />

        {/* Total */}
        <div className="flex items-center justify-between text-lg font-bold">
          <span>Total</span>
          <span>{formatCurrency(total)}</span>
        </div>

        <p className="text-xs text-muted-foreground">
          All amounts shown in minor units. Billed monthly in advance.
        </p>

        <Separator />

        {/* Effective Date Selector */}
        <div className="space-y-3">
          <Label>Effective Date</Label>
          <RadioGroup value={effectiveTiming} onValueChange={(v) => setEffectiveTiming(v as "immediate" | "scheduled")}>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="immediate" id="immediate" />
              <Label htmlFor="immediate" className="font-normal">
                Apply immediately
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="scheduled" id="scheduled" />
              <Label htmlFor="scheduled" className="font-normal">
                Schedule for future date
              </Label>
            </div>
          </RadioGroup>

          {effectiveTiming === "scheduled" && (
            <div className="space-y-2">
              <Label htmlFor="scheduled-date">Effective Date</Label>
              <div className="flex gap-2">
                <input
                  id="scheduled-date"
                  type="date"
                  aria-label="Scheduled effective date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
                <Button variant="outline" size="icon" aria-label="Select date">
                  <CalendarTodayIcon className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Changes will take effect on the selected date
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
