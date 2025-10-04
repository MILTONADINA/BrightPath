import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Lock, TrendingUp } from "lucide-react";
import { useState } from "react";
import { UpgradeRequestDialog } from "../settings/UpgradeRequestDialog";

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
      <Card className="border-dashed border-2 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-muted/50 to-muted/20 backdrop-blur-sm" />
        <CardHeader className="relative">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              {icon ? (
                <div className="text-muted-foreground">{icon}</div>
              ) : (
                <Lock className="h-5 w-5 text-muted-foreground" />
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
                  <Package className="h-4 w-4" />
                  <span>{requiredPlan} Plan</span>
                </div>
              )}
              {requiredFeature && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Lock className="h-4 w-4" />
                  <span>{requiredFeature} Feature</span>
                </div>
              )}
            </div>
            <Button 
              onClick={() => setShowUpgradeDialog(true)}
              className="w-full"
            >
              <TrendingUp className="h-4 w-4 mr-2" />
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
import { Package } from "lucide-react";
