/**
 * Accessible confirmation dialog component
 * Replaces native confirm() with proper focus management and ARIA attributes
 */

import { Button } from "@/components/ui/button";
import WarningIcon from "@mui/icons-material/Warning";
import { prodConsole } from "@/lib/production-logger";
import { reportActionError } from "@/components/shared/guardAction";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ConfirmationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "default" | "destructive";
  onConfirm: () => void | Promise<void>;
  /**
   * Set when onConfirm's rejection has already been shown to the user (e.g. the
   * mutation's onError toasts). The dialog then logs and stays open without a second toast.
   */
  errorReported?: boolean;
}

export function ConfirmationDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "default",
  onConfirm,
  errorReported = false,
}: ConfirmationDialogProps) {
  const handleConfirm = async () => {
    try {
      await onConfirm();
      onOpenChange(false);
    } catch (error) {
      if (errorReported) {
        prodConsole.error("Confirmed action failed", error);
      } else {
        reportActionError(error);
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-labelledby="confirmation-title"
        aria-describedby="confirmation-description"
      >
        <DialogHeader>
          <DialogTitle id="confirmation-title" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {variant === "destructive" && (
              <WarningIcon sx={{ height: 20, width: 20, color: 'error.main' }} aria-hidden="true" />
            )}
            {title}
          </DialogTitle>
          {description && (
            <DialogDescription id="confirmation-description">
              {description}
            </DialogDescription>
          )}
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {cancelText}
          </Button>
          <Button
            type="button"
            variant={variant === "destructive" ? "destructive" : "default"}
            onClick={() => { void handleConfirm(); /* handleConfirm catches and reports its own errors */ }}
          >
            {confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

