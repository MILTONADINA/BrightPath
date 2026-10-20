/**
 * Quota Block Dialog
 * Shows when user reaches 100% quota with upgrade options
 * Implements hard quota enforcement as per specification
 */

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

import PhoneIcon from "@mui/icons-material/Phone";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
  import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { Box } from "@mui/material";

interface QuotaBlockDialogProps {
  open: boolean;
  onClose: () => void;
  featureName: string;
  currentUsage: number;
  limit: number;
  unit?: string;
  resetDate?: string;
  alternativeAction?: {
    label: string;
    action: () => void;
    icon?: React.ReactNode;
  };
}

export function QuotaBlockDialog({
  open,
  onClose,
  featureName,
  currentUsage,
  limit,
  unit = "",
  resetDate,
  alternativeAction,
}: QuotaBlockDialogProps) {
  const navigate = useNavigate();
  const _percentUsed = limit > 0 ? (currentUsage / limit) * 100 : 100;

  const handleUpgrade = () => {
    void navigate("/settings/billing?upgrade=true"); // void: router navigation does not reject unhandled
    onClose();
  };

  const handleContactSales = () => {
    // Open the help/support center (real public route) pre-filtered for sales enquiries
    void navigate("/help?type=custom-quote"); // void: router navigation does not reject unhandled
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <WarningIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
            Quota Limit Reached
          </DialogTitle>
          <DialogDescription>
            You've reached your plan's limit for {featureName}
          </DialogDescription>
        </DialogHeader>

        <Alert variant="destructive">
          <WarningIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            You've used all {limit}{unit} of your {featureName} quota. To continue using this feature, please upgrade your plan or wait until your quota resets.
          </AlertDescription>
        </Alert>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          {/* Usage Display */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Current Usage</Box>
              <Box component="span" sx={{ fontWeight: 500 }}>
                {currentUsage} / {limit}{unit} (100%)
              </Box>
            </Box>
            <Progress value={100} sx={{ height: 8 }} />
          </Box>

          {/* Reset Date */}
          {resetDate && (
            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Your quota will reset on {format(new Date(resetDate), "MMMM d, yyyy")}
            </Box>
          )}

          {/* Alternative Action */}
          {alternativeAction && (
            <Alert>
              <AlertDescription sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>
                  You can use an alternative method instead:
                </Box>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={alternativeAction.action}
                  sx={{ width: '100%', justifyContent: 'flex-start' }}
                >
                  {alternativeAction.icon}
                  {alternativeAction.label}
                </Button>
              </AlertDescription>
            </Alert>
          )}
        </Box>

        <DialogFooter sx={{ flexDirection: { sm: 'row' }, gap: 1 }}>
          <Button variant="outline" onClick={onClose} sx={{ width: { sm: 'auto' } }}>
            Cancel
          </Button>
          {alternativeAction && (
            <Button
              variant="outline"
              onClick={alternativeAction.action}
              sx={{ width: { sm: 'auto' }, display: 'flex', alignItems: 'center', gap: 1 }}
            >
              {alternativeAction.icon}
              {alternativeAction.label}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={handleContactSales}
            sx={{ width: { sm: 'auto' } }}
          >
            <PhoneIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Contact Sales
          </Button>
          <Button
            onClick={handleUpgrade}
            sx={{ width: { sm: 'auto' }, display: 'flex', alignItems: 'center', gap: 1 }}
          >
            <TrendingUpIcon sx={{ height: 16, width: 16 }} />
            Upgrade Plan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

