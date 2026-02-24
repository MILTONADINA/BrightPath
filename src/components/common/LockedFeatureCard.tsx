import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import InventoryIcon from "@mui/icons-material/Inventory";
import LockIcon from "@mui/icons-material/Lock";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { UpgradeRequestDialog } from "@/components/settings/UpgradeRequestDialog";

interface LockedFeatureCardProps {
  title: string;
  description: string;
  requiredPlan?: string;
  requiredFeature?: string;
  icon?: React.ReactNode;
}

export function LockedFeatureCard({
  title,
  description,
  requiredPlan,
  requiredFeature,
  icon,
}: LockedFeatureCardProps) {
  const [showUpgradeDialog, setShowUpgradeDialog] = useState(false);

  return (
    <>
      <Card className="border-dashed border-2 relative overflow-hidden bg-muted/30">
        <CardHeader className="relative">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              {icon ? (
                <div className="text-muted-foreground">{icon}</div>
              ) : (
                <LockIcon className="h-5 w-5 text-muted-foreground" />
              )}
              <div>
                <CardTitle className="flex items-center gap-2">
                  {title}
                  <Badge variant="outline" className="ml-2">
                    Locked
                  </Badge>
                </CardTitle>
                <CardDescription className="mt-1">{description}</CardDescription>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="relative">
          <div className="space-y-3">
            <div className="rounded-lg bg-background/80 p-4 border">
              <p className="text-sm font-medium mb-2">This requires:</p>
              {requiredPlan && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <InventoryIcon className="h-4 w-4" />
                  <span>{requiredPlan} Plan</span>
                </div>
              )}
              {requiredFeature && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <LockIcon className="h-4 w-4" />
                  <span>{requiredFeature} Feature</span>
                </div>
              )}
            </div>
            <Button 
              onClick={() => setShowUpgradeDialog(true)}
              className="w-full"
            >
              <TrendingUpIcon className="h-4 w-4 mr-2" />
              Request Upgrade
            </Button>
          </div>
        </CardContent>
      </Card>

      <UpgradeRequestDialog
        open={showUpgradeDialog}
        onOpenChange={setShowUpgradeDialog}
        currentPlan={null}
      />
    </>
  );
}

// Import missing icon
