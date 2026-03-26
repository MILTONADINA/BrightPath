import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { Box } from "@mui/material";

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
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>{plan.template_snapshot.name}</CardTitle>
            <CardDescription>Current subscription plan</CardDescription>
          </div>
          <Badge variant={getStatusColor(plan.status)}>{plan.status}</Badge>
        </Box>
      </CardHeader>

      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Pricing */}
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
          <Box sx={{ fontSize: '1.875rem', fontWeight: 700 }}>
            KES {plan.cadence === "monthly" ? plan.monthly_price.toLocaleString() : plan.annual_price.toLocaleString()}
          </Box>
          <Box sx={{ color: 'text.secondary' }}>/ {plan.cadence}</Box>
        </Box>

        {/* Billing Info */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem' }}>
            <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            <Box component="span" sx={{ color: 'text.secondary' }}>Started:</Box>
            <Box component="span" sx={{ fontWeight: 500 }}>{format(new Date(plan.effective_date), "MMM dd, yyyy")}</Box>
          </Box>
          {plan.end_date && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem' }}>
              <CalendarTodayIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              <Box component="span" sx={{ color: 'text.secondary' }}>Ends:</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>{format(new Date(plan.end_date), "MMM dd, yyyy")}</Box>
            </Box>
          )}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem' }}>
            <CreditCardIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
            <Box component="span" sx={{ color: 'text.secondary' }}>Billing:</Box>
            <Box component="span" sx={{ fontWeight: 500, textTransform: 'capitalize' }}>{plan.cadence}</Box>
          </Box>
        </Box>

        {/* Features */}
        <div>
          <Box component="h4" sx={{ fontWeight: 500, mb: 1.5 }}>Plan Features</Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {Object.entries(features).map(([key, value]) => (
              <Box key={key} sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem' }}>
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                <span>{key.replace(/_/g, " ")}</span>
                {typeof value === "boolean" && value ? (
                  <Badge variant="outline" sx={{ ml: 'auto' }}>Enabled</Badge>
                ) : typeof value === "number" || typeof value === "string" ? (
                  <Badge variant="outline" sx={{ ml: 'auto' }}>{value}</Badge>
                ) : null}
              </Box>
            ))}
          </Box>
        </div>

        {/* Parameters */}
        {Object.keys(parameters).length > 0 && (
          <div>
            <Box component="h4" sx={{ fontWeight: 500, mb: 1.5 }}>Usage Limits</Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {Object.entries(parameters).map(([key, value]) => (
                <Box key={key} sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem' }}>
                  <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  <span>{key.replace(/_/g, " ")}</span>
                  <Badge variant="secondary" sx={{ ml: 'auto' }}>
                    {typeof value === "object" && value !== null && 'limit' in value 
                      ? value.limit || "Unlimited" 
                      : String(value)}
                  </Badge>
                </Box>
              ))}
            </Box>
          </div>
        )}

        {/* Actions */}
        <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }}>
          <Button variant="outline" sx={{ width: '100%' }}>
            View Plan Details
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
