/**
 * Impersonate User Dialog
 * Allows platform admins to impersonate users for support
 * Requires reason and logs all actions
 */

import Box from "@mui/material/Box";
import ErrorIcon from "@mui/icons-material/Error";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface ImpersonateUserDialogProps {
  open: boolean;
  onClose: () => void;
  targetUserId: string;
  targetUserName?: string;
  targetTenantName?: string;
  onImpersonate?: () => void;
}

export function ImpersonateUserDialog({
  open,
  onClose,
  targetUserId,
  targetUserName,
  targetTenantName,
}: ImpersonateUserDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ManageAccountsIcon sx={{ height: 20, width: 20 }} />
            Impersonate User
          </DialogTitle>
          <DialogDescription>
            Review the requested support identity before choosing a supported access workflow.
          </DialogDescription>
        </DialogHeader>

        <Alert>
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            <strong>Impersonation unavailable:</strong> BrightPath does not yet issue a target-scoped credential that preserves both the platform administrator and target identities. No identity switch will be attempted.
          </AlertDescription>
        </Alert>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Target User</Label>
            <Input
              value={targetUserName || targetUserId}
              disabled
              sx={{ bgcolor: 'grey.100' }}
            />
          </Box>

          {targetTenantName && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Tenant</Label>
              <Input
                value={targetTenantName}
                disabled
                sx={{ bgcolor: 'grey.100' }}
              />
            </Box>
          )}

        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled
            title="Target-scoped impersonation sessions are not implemented"
            sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
          >
            <ManageAccountsIcon sx={{ height: 16, width: 16 }} />
            Start Impersonation (Unavailable)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
