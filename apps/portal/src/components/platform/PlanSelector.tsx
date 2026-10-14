import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import Box from "@mui/material/Box";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

import { type SubscriptionPlanData } from "@/lib/api/financial/subscription-management";

type SubscriptionPlan = SubscriptionPlanData;

interface PlanSelectorProps {
  plans: SubscriptionPlan[] | undefined;
  isLoading: boolean;
  onCreatePlan: () => void;
  onEditPlan: (plan: SubscriptionPlan) => void;
  onDeletePlan: (planId: string) => void;
}

export function PlanSelector({
  plans,
  isLoading,
  onCreatePlan,
  onEditPlan,
  onDeletePlan,
}: PlanSelectorProps) {
  return (
    <Card>
      <CardHeader
        sx={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div>
          <CardTitle>Subscription Plans</CardTitle>
          <CardDescription>
            Create and manage subscription tiers
          </CardDescription>
        </div>
        <Button onClick={onCreatePlan}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Create Plan
        </Button>
      </CardHeader>
      <CardContent>
        <Box
          sx={{
            display: "grid",
            gap: 2,
            gridTemplateColumns: { lg: "repeat(3, 1fr)" },
          }}
        >
          {isLoading ? (
            <p>Loading plans...</p>
          ) : plans && plans.length > 0 ? (
            plans.map((plan: SubscriptionPlan) => (
              <Card key={plan.id} sx={{ overflow: "hidden" }}>
                <CardHeader sx={{ bgcolor: "action.hover" }}>
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                    }}
                  >
                    <div>
                      <CardTitle sx={{ fontSize: "1.125rem" }}>
                        {plan.name}
                      </CardTitle>
                      <Badge
                        variant={plan.is_active ? "default" : "secondary"}
                      >
                        {plan.tier}
                      </Badge>
                    </div>
                    <Box sx={{ display: "flex", gap: 1 }}>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onEditPlan(plan)}
                        aria-label={`Edit ${plan.name}`}
                      >
                        <EditIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => onDeletePlan(plan.id)}
                        aria-label={`Delete ${plan.name}`}
                      >
                        <DeleteIcon
                          sx={{ height: 16, width: 16, color: "error.main" }}
                        />
                      </Button>
                    </Box>
                  </Box>
                </CardHeader>
                <CardContent sx={{ pt: 2 }}>
                  <Box
                    component="p"
                    sx={{
                      fontSize: "0.875rem",
                      color: "text.secondary",
                      mb: 2,
                    }}
                  >
                    {plan.description || ""}
                  </Box>
                  <Box
                    sx={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 1,
                      fontSize: "0.875rem",
                    }}
                  >
                    <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                      <Box component="span" sx={{ color: "text.secondary" }}>
                        Price:
                      </Box>
                      <Box component="span" sx={{ fontWeight: 600 }}>
                        {plan.price_monthly || plan.monthly_price || '0'}/month (currency unavailable)
                      </Box>
                    </Box>
                    <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                      <Box component="span" sx={{ color: "text.secondary" }}>
                        Classes:
                      </Box>
                      <span>{plan.max_classes ?? plan.max_students ?? 0}</span>
                    </Box>
                    <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                      <Box component="span" sx={{ color: "text.secondary" }}>
                        Students:
                      </Box>
                      <span>{plan.max_students || 0}</span>
                    </Box>
                    <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                      <Box component="span" sx={{ color: "text.secondary" }}>
                        Teachers:
                      </Box>
                      <span>{plan.max_teachers ?? plan.max_staff ?? 0}</span>
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            ))
          ) : (
            <Box
              component="p"
              sx={{
                gridColumn: "1 / -1",
                textAlign: "center",
                color: "text.secondary",
              }}
            >
              No subscription plans yet. Create your first plan!
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
