import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import BoltIcon from "@mui/icons-material/Bolt";
import CheckIcon from "@mui/icons-material/Check";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { toast } from "sonner";
import { PlanInstance } from "@/types/common";

interface SubscriptionUpgradeDialogProps {
  currentPlan: PlanInstance;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SubscriptionUpgradeDialog({
  currentPlan,
  open,
  onOpenChange,
}: SubscriptionUpgradeDialogProps) {
  const [selectedPlan, setSelectedPlan] = useState<string>("");

  const upgradePlans = [
    {
      id: "professional",
      name: "Professional",
      price: 15000,
      features: [
        "500 Active Users",
        "50 GB Storage",
        "Advanced Analytics",
        "Priority Support",
        "Custom Integrations",
      ],
      recommended: true,
    },
    {
      id: "enterprise",
      name: "Enterprise",
      price: 30000,
      features: [
        "Unlimited Users",
        "200 GB Storage",
        "Advanced Security",
        "24/7 Dedicated Support",
        "Custom Development",
        "SLA Guarantee",
      ],
      recommended: false,
    },
  ];

  const handleUpgrade = () => {
    if (!selectedPlan) {
      toast.error("Please select a plan");
      return;
    }

    toast.success("Upgrade request submitted");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Upgrade Your Subscription</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Current Plan Info */}
          <div className="bg-muted p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Current Plan</p>
                <p className="text-lg font-semibold">
                  {(currentPlan?.template_snapshot as { name?: string })?.name || "Basic Plan"}
                </p>
              </div>
              <p className="text-2xl font-bold">
                {new Intl.NumberFormat("en-KE", {
                  style: "currency",
                  currency: "KES",
                }).format(currentPlan?.monthly_price || 0)}
                <span className="text-sm font-normal text-muted-foreground">
                  /month
                </span>
              </p>
            </div>
          </div>

          {/* Upgrade Options */}
          <div className="grid grid-cols-2 gap-4">
            {upgradePlans.map((plan) => (
              <Card
                key={plan.id}
                className={`cursor-pointer transition-all ${
                  selectedPlan === plan.id
                    ? "ring-2 ring-primary border-primary"
                    : "hover:border-primary/50"
                }`}
                onClick={() => setSelectedPlan(plan.id)}
              >
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {/* Header */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-xl font-bold">{plan.name}</h3>
                        {plan.recommended && (
                          <Badge variant="default">
                            <TrendingUpIcon className="mr-1 h-3 w-3" />
                            Recommended
                          </Badge>
                        )}
                      </div>
                      <div className="text-3xl font-bold">
                        {new Intl.NumberFormat("en-KE", {
                          style: "currency",
                          currency: "KES",
                        }).format(plan.price)}
                        <span className="text-base font-normal text-muted-foreground">
                          /month
                        </span>
                      </div>
                    </div>

                    {/* Features */}
                    <ul className="space-y-2">
                      {plan.features.map((feature, i) => (
                        <li key={i} className="flex items-center gap-2 text-sm">
                          <CheckIcon className="h-4 w-4 text-green-600" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>

                    {/* Savings */}
                    {currentPlan && (
                      <div className="bg-green-50 text-green-700 p-3 rounded-lg text-sm">
                        <div className="flex items-center gap-2">
                          <BoltIcon className="h-4 w-4" />
                          <span className="font-medium">
                            Additional cost:{" "}
                            {new Intl.NumberFormat("en-KE", {
                              style: "currency",
                              currency: "KES",
                            }).format(plan.price - currentPlan.monthly_price)}
                            /month
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Upgrade Info */}
          <div className="bg-blue-50 text-blue-700 p-4 rounded-lg text-sm">
            <h4 className="font-semibold mb-2">What happens when you upgrade?</h4>
            <ul className="space-y-1">
              <li>• Your new plan takes effect immediately</li>
              <li>• You'll be charged a prorated amount for the current billing cycle</li>
              <li>• All new features will be available right away</li>
              <li>• You can downgrade at any time (takes effect next billing cycle)</li>
            </ul>
          </div>

          {/* Actions */}
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpgrade} disabled={!selectedPlan}>
              <BoltIcon className="mr-2 h-4 w-4" />
              Upgrade Now
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
