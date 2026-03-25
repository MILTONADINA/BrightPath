/**
 * Plan Management
 * Configure and assign plans to tenants/networks
 */

import { useQuery } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BoltIcon from "@mui/icons-material/Bolt";
import PeopleIcon from "@mui/icons-material/People";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fetchAllPlans } from "@/lib/api/platform";
import Box from "@mui/material/Box";

export default function PlanManagement() {
  const { data: plans, isLoading } = useQuery({
    queryKey: ["platform-plans"],
    queryFn: () => fetchAllPlans(),
  });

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
                  <Badge className={getTierColor(plan.tier)}>{plan.tier}</Badge>
                </Box>
                <CardTitle sx={{ mt: 2 }}>{plan.name}</CardTitle>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div>
                    <Box component="span" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>${plan.base_price || 0}</Box>
                    <Box component="span" sx={{ color: 'text.secondary' }}>/month</Box>
                  </div>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Box component="h4" sx={{ fontWeight: 600, fontSize: '0.875rem' }}>Features:</Box>
                    <Box component="ul" sx={{ fontSize: '0.875rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      {plan.features && Object.entries(plan.features).map(([key, enabled]) => (
                        enabled && <li key={key}>• {key.replace(/_/g, " ")}</li>
                      ))}
                    </Box>
                  </Box>
                  <Button variant="outline" sx={{ width: '100%' }}>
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
