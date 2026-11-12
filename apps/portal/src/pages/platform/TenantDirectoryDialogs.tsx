import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ImpersonateUserDialog } from "@/components/platform/ImpersonateUserDialog";
import Box from "@mui/material/Box";
import type { TenantDirectoryItem } from "@/lib/api/platform";

interface TenantDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tenant: TenantDirectoryItem | null;
}

export function TenantDetailsDialog({ open, onOpenChange, tenant }: TenantDetailsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>Tenant Details</DialogTitle>
          <DialogDescription>Detailed information about {tenant?.name}</DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <div>
              <Label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Tenant ID</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{tenant?.id}</Box>
            </div>
            <div>
              <Label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Institution Level</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', textTransform: 'capitalize' }}>{tenant?.institution_level}</Box>
            </div>
            <div>
              <Label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Country</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{tenant?.country_code}</Box>
            </div>
            <div>
              <Label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Currency</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{tenant?.currency}</Box>
            </div>
            <div>
              <Label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Created</Label>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                {tenant?.created_at && new Date(tenant.created_at).toLocaleString()}
              </Box>
            </div>
            <div>
              <Label sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</Label>
              <Badge variant={tenant?.active === false ? "destructive" : "default"}>
                {tenant?.active === false ? "Suspended" : "Active"}
              </Badge>
            </div>
          </Box>
        </Box>
      </DialogContent>
    </Dialog>
  );
}

// Subscription and suspend dialogs were retired (feature 36 US-36.2, FR-022):
// they wrote the legacy subscription upsert and PATCH status. Subscription
// terms, trials, restriction and lift live on the tenant lifecycle screens.

interface ImpersonateDialogWrapperProps {
  open: boolean;
  onClose: () => void;
  user: { id: string; name: string; tenantName: string } | null;
}

export function ImpersonateDialogWrapper({ open, onClose, user }: ImpersonateDialogWrapperProps) {
  if (!user) return null;
  return (
    <ImpersonateUserDialog
      open={open}
      onClose={onClose}
      targetUserId={user.id}
      targetUserName={user.name}
      targetTenantName={user.tenantName}
      onImpersonate={onClose}
    />
  );
}
