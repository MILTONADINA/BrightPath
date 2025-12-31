import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";

type PlanInstance = {
  id: string;
  status: string;
  cadence: string;
  monthly_price: number;
  annual_price: number;
  effective_date: string;
  end_date: string | null;
  template_snapshot: {
    name: string;
    features: Record<string, string | number | boolean>;
    parameters: Record<string, string | number | { limit?: string | number }>;
  };
};

export function SubscriptionPlanCard({ plan }: { plan: PlanInstance }) {
  const features = plan.template_snapshot.features || {};
  const parameters = plan.template_snapshot.parameters || {};

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
        return "default";
      case "trial":
        return "secondary";
      case "suspended":
        return "destructive";
      case "cancelled":
        return "outline";
      default:
        return "outline";
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle>{plan.template_snapshot.name}</CardTitle>
            <CardDescription>Current subscription plan</CardDescription>
          </div>
          <Badge variant={getStatusColor(plan.status)}>{plan.status}</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Pricing */}
        <div className="flex items-baseline gap-2">
          <div className="text-3xl font-bold">
            KES {plan.cadence === "monthly" ? plan.monthly_price.toLocaleString() : plan.annual_price.toLocaleString()}
          </div>
          <div className="text-muted-foreground">/ {plan.cadence}</div>
        </div>

        {/* Billing Info */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm">
            <CalendarTodayIcon className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">Started:</span>
            <span className="font-medium">{format(new Date(plan.effective_date), "MMM dd, yyyy")}</span>
          </div>
          {plan.end_date && (
            <div className="flex items-center gap-2 text-sm">
              <CalendarTodayIcon className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Ends:</span>
              <span className="font-medium">{format(new Date(plan.end_date), "MMM dd, yyyy")}</span>
            </div>
          )}
          <div className="flex items-center gap-2 text-sm">
            <CreditCardIcon className="h-4 w-4 text-muted-foreground" />
            <span className="text-muted-foreground">Billing:</span>
            <span className="font-medium capitalize">{plan.cadence}</span>
          </div>
        </div>

        {/* Features */}
        <div>
          <h4 className="font-medium mb-3">Plan Features</h4>
          <div className="space-y-2">
            {Object.entries(features).map(([key, value]) => (
              <div key={key} className="flex items-center gap-2 text-sm">
                <CheckCircleIcon className="h-4 w-4 text-green-600" />
                <span>{key.replace(/_/g, " ")}</span>
                {typeof value === "boolean" && value ? (
                  <Badge variant="outline" className="ml-auto">Enabled</Badge>
                ) : typeof value === "number" || typeof value === "string" ? (
                  <Badge variant="outline" className="ml-auto">{value}</Badge>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        {/* Parameters */}
        {Object.keys(parameters).length > 0 && (
          <div>
            <h4 className="font-medium mb-3">Usage Limits</h4>
            <div className="space-y-2">
              {Object.entries(parameters).map(([key, value]) => (
                <div key={key} className="flex items-center gap-2 text-sm">
                  <TrendingUpIcon className="h-4 w-4 text-muted-foreground" />
                  <span>{key.replace(/_/g, " ")}</span>
                  <Badge variant="secondary" className="ml-auto">
                    {typeof value === "object" && value !== null && 'limit' in value 
                      ? value.limit || "Unlimited" 
                      : String(value)}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="pt-4 border-t">
          <Button variant="outline" className="w-full">
            View Plan Details
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
