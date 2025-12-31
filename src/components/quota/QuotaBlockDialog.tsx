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
import MailIcon from "@mui/icons-material/Mail";
import PhoneIcon from "@mui/icons-material/Phone";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
  import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";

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
  const percentUsed = limit > 0 ? (currentUsage / limit) * 100 : 100;

  const handleUpgrade = () => {
    navigate("/settings/billing?upgrade=true");
    onClose();
  };

  const handleContactSales = () => {
    // Open support form or contact sales
    navigate("/support?type=custom-quote");
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <WarningIcon className="h-5 w-5 text-destructive" />
            Quota Limit Reached
          </DialogTitle>
          <DialogDescription>
            You've reached your plan's limit for {featureName}
          </DialogDescription>
        </DialogHeader>

        <Alert variant="destructive">
          <WarningIcon className="h-4 w-4" />
          <AlertDescription>
            You've used all {limit}{unit} of your {featureName} quota. To continue using this feature, please upgrade your plan or wait until your quota resets.
          </AlertDescription>
        </Alert>

        <div className="space-y-4 py-4">
          {/* Usage Display */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Current Usage</span>
              <span className="font-medium">
                {currentUsage} / {limit}{unit} (100%)
              </span>
            </div>
            <Progress value={100} className="h-2" />
          </div>

          {/* Reset Date */}
          {resetDate && (
            <div className="text-sm text-muted-foreground">
              Your quota will reset on {format(new Date(resetDate), "MMMM d, yyyy")}
            </div>
          )}

          {/* Alternative Action */}
          {alternativeAction && (
            <Alert>
              <AlertDescription className="space-y-2">
                <p className="text-sm">
                  You can use an alternative method instead:
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={alternativeAction.action}
                  className="w-full justify-start"
                >
                  {alternativeAction.icon}
                  {alternativeAction.label}
                </Button>
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button variant="outline" onClick={onClose} className="w-full sm:w-auto">
            Cancel
          </Button>
          {alternativeAction && (
            <Button
              variant="outline"
              onClick={alternativeAction.action}
              className="w-full sm:w-auto flex items-center gap-2"
            >
              {alternativeAction.icon}
              {alternativeAction.label}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={handleContactSales}
            className="w-full sm:w-auto"
          >
            <PhoneIcon className="h-4 w-4 mr-2" />
            Contact Sales
          </Button>
          <Button
            onClick={handleUpgrade}
            className="w-full sm:w-auto flex items-center gap-2"
          >
            <TrendingUpIcon className="h-4 w-4" />
            Upgrade Plan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

