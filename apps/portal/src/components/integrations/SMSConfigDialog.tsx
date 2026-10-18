import SmsFailedIcon from "@mui/icons-material/SmsFailed";
import Box from "@mui/material/Box";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface SMSConfigDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Tenant SMS credentials are deliberately not editable yet.
 *
 * Outbound delivery currently resolves deployment-managed credentials rather
 * than `sms_settings`. Presenting provider, enablement, or test controls here
 * would therefore claim that saved tenant state controls delivery when it does
 * not. Keep this boundary read-only until every sender resolves the encrypted,
 * active tenant configuration server-side.
 */
export function SMSConfigDialog({ open, onOpenChange }: SMSConfigDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: "600px" }}>
        <DialogHeader>
          <DialogTitle>SMS Gateway Configuration</DialogTitle>
          <DialogDescription>
            SMS delivery is currently managed at the BrightPath deployment level.
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ py: 2 }}>
          <Alert variant="destructive">
            <SmsFailedIcon sx={{ height: 18, width: 18 }} />
            <AlertDescription>
              Tenant-managed SMS delivery is unavailable. Provider credentials,
              enablement, and connection tests cannot be changed here because
              they do not yet control outbound messages. Contact platform support
              before relying on SMS delivery.
            </AlertDescription>
          </Alert>
        </Box>

        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
