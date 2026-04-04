import CircularProgress from "@mui/material/CircularProgress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ImpersonateUserDialog } from "@/components/platform/ImpersonateUserDialog";
import { TenantSubscriptionManager } from "@/components/platform/TenantSubscriptionManager";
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

interface SubscriptionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tenant: TenantDirectoryItem | null;
}

export function SubscriptionDialog({ open, onOpenChange, tenant }: SubscriptionDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '80vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle>Manage Subscription</DialogTitle>
          <DialogDescription>Manage subscription for {tenant?.name}</DialogDescription>
        </DialogHeader>
        {tenant && (
          <TenantSubscriptionManager tenantId={tenant.id} tenantName={tenant.name} onClose={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface SuspendDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tenant: TenantDirectoryItem | null;
  onSuspend: () => void;
  isPending: boolean;
}

export function SuspendDialog({ open, onOpenChange, tenant, onSuspend, isPending }: SuspendDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Suspend Tenant</DialogTitle>
          <DialogDescription>
            Are you sure you want to suspend {tenant?.name}? This will prevent all users from accessing the system.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="destructive" onClick={onSuspend} disabled={isPending}>
            {isPending && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
            Suspend
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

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
