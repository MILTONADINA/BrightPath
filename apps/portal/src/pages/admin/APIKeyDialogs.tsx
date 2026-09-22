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
