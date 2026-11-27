/**
 * Plan Management
 * Configure and assign plans to tenants/networks
 */

import { useQuery } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fetchAllPlans } from "@/lib/api/platform";
import { PLAN_CATALOG_CURRENCY } from "@/lib/platform-billing";
import { formatMoneyWithCurrencySymbol } from "@/lib/currency-code-display";
import Box from "@mui/material/Box";

export default function PlanManagement() {
  const { data: plans } = useQuery({
    queryKey: ["platform-plans"],
    queryFn: () => fetchAllPlans(),
  });

  const getTierColor = (tier: string): "default" | "secondary" | "destructive" | "outline" | "success" | "warning" => {
    switch (tier) {
      case "free":
        return "outline";
      case "basic":
        return "secondary";
      case "standard":
        return "secondary";
      default:
        return "warning";
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Plan Management</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>Configure subscription plans and entitlements</Box>
      </div>

      <Box sx={{ gridTemplateColumns: { lg: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 3 }}>
        {plans?.map((plan) => {
          return (
            <Card key={plan.id}>
              <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <AttachMoneyIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
                  <Badge variant={getTierColor(plan.tier ?? "")}>{plan.tier}</Badge>
                </Box>
                <CardTitle sx={{ mt: 2 }}>{plan.name}</CardTitle>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div>
                    <Box component="span" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>
                      {formatMoneyWithCurrencySymbol(
                        plan.pricing.monthly,
                        PLAN_CATALOG_CURRENCY,
                      )}
                    </Box>
                    <Box component="span" sx={{ color: 'text.secondary' }}>/month</Box>
                  </div>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Box component="h4" sx={{ fontWeight: 600, fontSize: '0.875rem' }}>Features:</Box>
                    <Box component="ul" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      {plan.features && Object.entries(plan.features).map(([key, enabled]) => (
                        Boolean(enabled) && <li key={key}>• {key.replace(/_/g, " ")}</li>
                      ))}
                    </Box>
                  </Box>
                  <Button variant="outline" sx={{ width: '100%' }} disabled title="Plan editing coming soon" aria-label="Edit Plan (coming soon)">
                    Edit Plan
                  </Button>
                </Box>
              </CardContent>
            </Card>
          );
        })}
      </Box>
    </Box>
  );
}
