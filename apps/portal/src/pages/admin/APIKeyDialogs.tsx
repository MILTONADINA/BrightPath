import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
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
import Box from "@mui/material/Box";

const availablePermissions = [
  { id: "students:read", label: "Read Students" },
  { id: "students:write", label: "Write Students" },
  { id: "grades:read", label: "Read Grades" },
  { id: "grades:write", label: "Write Grades" },
  { id: "attendance:read", label: "Read Attendance" },
  { id: "attendance:write", label: "Write Attendance" },
  { id: "fees:read", label: "Read Fees" },
  { id: "fees:write", label: "Write Fees" },
];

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
  formData,
  setFormData,
  onSubmit,
  togglePermission,
}: CreateAPIKeyDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
        <DialogHeader>
          <DialogTitle>Create API Key</DialogTitle>
          <DialogDescription>
            Generate a new API key for programmatic access
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="name">Key Name *</Label>
            <Input
              id="name"
              placeholder="e.g., SIS Integration"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="rateLimit">Rate Limit (requests/minute)</Label>
            <Input
              id="rateLimit"
              type="number"
              min={10}
              max={10000}
              value={formData.rate_limit}
              onChange={(e) =>
                setFormData({ ...formData, rate_limit: parseInt(e.target.value) || 1000 })
              }
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Permissions *</Label>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1, mt: 1 }}>
              {availablePermissions.map((perm) => (
                <Box key={perm.id} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Checkbox
                    id={perm.id}
                    checked={formData.permissions.includes(perm.id)}
                    onCheckedChange={() => togglePermission(perm.id)}
                  />
                  <Box
                    component="label"
                    htmlFor={perm.id}
                    sx={{ lineHeight: 1, fontSize: '0.875rem', fontWeight: 500 }}
                  >
                    {perm.label}
                  </Box>
                </Box>
              ))}
            </Box>
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} aria-label="Cancel creation">
            Cancel
          </Button>
          <Button onClick={onSubmit} aria-label="Confirm create key">Create Key</Button>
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
          <AlertDialogTitle>Revoke API Key?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. Any integrations using this key will
            stop working immediately.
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
