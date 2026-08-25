import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { APIKeyAvailabilityNotice } from "@/components/integrations/APIKeyAvailabilityNotice";

interface APIKeyFormData {
  name: string;
  permissions: string[];
  rate_limit: number;
}

interface CreateAPIKeyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  formData: APIKeyFormData;
  setFormData: React.Dispatch<React.SetStateAction<APIKeyFormData>>;
  onSubmit: () => void;
  togglePermission: (permissionId: string) => void;
}

export function CreateAPIKeyDialog({
  open,
  onOpenChange,
}: CreateAPIKeyDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
        <DialogHeader>
          <DialogTitle>API-key issuance unavailable</DialogTitle>
          <DialogDescription>
            No BrightPath request path currently accepts API keys.
          </DialogDescription>
        </DialogHeader>
        <APIKeyAvailabilityNotice />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface RevokeAPIKeyDialogProps {
  revokeKeyId: string | null;
  onClose: () => void;
  onRevoke: () => void;
}

export function RevokeAPIKeyDialog({
  revokeKeyId,
  onClose,
  onRevoke,
}: RevokeAPIKeyDialogProps) {
  return (
    <AlertDialog open={!!revokeKeyId} onOpenChange={onClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Revoke stored API-key record?</AlertDialogTitle>
          <AlertDialogDescription>
            This marks the legacy record revoked. No request currently
            authenticates with this record, so it is not an active credential.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
            onClick={onRevoke}
          >
            Revoke
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
