import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import InventoryIcon from "@mui/icons-material/Inventory";
import LockIcon from "@mui/icons-material/Lock";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { UpgradeRequestDialog } from "@/components/settings/UpgradeRequestDialog";
import { Box } from "@mui/material";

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
      <Card sx={{ position: 'relative', overflow: 'hidden', border: '2px dashed', borderColor: 'divider', bgcolor: 'action.hover' }}>
        <CardHeader sx={{ position: 'relative' }}>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              {icon ? (
                <Box sx={{ color: 'text.secondary' }}>{icon}</Box>
              ) : (
                <LockIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
              )}
              <div>
                <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {title}
                  <Badge variant="outline" sx={{ ml: 1 }}>
                    Locked
                  </Badge>
                </CardTitle>
                <CardDescription sx={{ mt: 0.5 }}>{description}</CardDescription>
              </div>
            </Box>
          </Box>
        </CardHeader>
        <CardContent sx={{ position: 'relative' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box sx={{ borderRadius: 2, p: 2, border: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1 }}>This requires:</Box>
              {requiredPlan && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                  <InventoryIcon sx={{ height: 16, width: 16 }} />
                  <span>{requiredPlan} Plan</span>
                </Box>
              )}
              {requiredFeature && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                  <LockIcon sx={{ height: 16, width: 16 }} />
                  <span>{requiredFeature} Feature</span>
                </Box>
              )}
            </Box>
            <Button 
              onClick={() => setShowUpgradeDialog(true)}
              sx={{ width: '100%' }}
            >
              <TrendingUpIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Request Upgrade
            </Button>
          </Box>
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
