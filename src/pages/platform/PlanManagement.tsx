/**
 * Plan Management
 * Configure and assign plans to tenants/networks
 */

import { useQuery } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BoltIcon from "@mui/icons-material/Bolt";
import PeopleIcon from "@mui/icons-material/People";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function PlanManagement() {
  const { data: plans, isLoading } = useQuery({
    queryKey: ["platform-plans"],
    queryFn: async () => {
      // @ts-expect-error - platform schema
      const { data, error } = await (supabase as Record<string, unknown>)
        .from("plan_catalog")
        .select("id, tier_name, display_name, description, monthly_price, annual_price, trial_days, is_active, sort_order, metadata, created_at, updated_at")
        .order("tier_name");

      if (error) throw error;
      return data;
    },
  });

  const getTierIcon = (tier: string) => {
    switch (tier) {
      case "free":
        return Users;
      case "basic":
        return DollarSign;
      case "standard":
        return Zap;
      default:
        return Crown;
    }
  };

  const getTierColor = (tier: string) => {
    switch (tier) {
      case "free":
        return "bg-gray-100 text-gray-800";
      case "basic":
        return "bg-blue-100 text-blue-800";
      case "standard":
        return "bg-purple-100 text-purple-800";
      default:
        return "bg-yellow-100 text-yellow-800";
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Plan Management</h1>
        <p className="text-muted-foreground">Configure subscription plans and entitlements</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {plans?.map((plan) => {
          const Icon = getTierIcon(plan.tier);
          return (
            <Card key={plan.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <Icon className="h-8 w-8 text-primary" />
                  <Badge className={getTierColor(plan.tier)}>{plan.tier}</Badge>
                </div>
                <CardTitle className="mt-4">{plan.name}</CardTitle>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <span className="text-3xl font-bold">${plan.base_price || 0}</span>
                    <span className="text-muted-foreground">/month</span>
                  </div>
                  <div className="space-y-2">
                    <h4 className="font-semibold text-sm">Features:</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      {plan.features && Object.entries(plan.features).map(([key, enabled]) => (
                        enabled && <li key={key}>• {key.replace(/_/g, " ")}</li>
                      ))}
                    </ul>
                  </div>
                  <Button variant="outline" className="w-full">
                    Edit Plan
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
