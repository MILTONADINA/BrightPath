import CircularProgress from "@mui/material/CircularProgress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import Box from "@mui/material/Box";

interface Tenant {
  id: string;
  name: string;
}

interface DistributeTemplateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tenants: Tenant[] | undefined;
  isDistributing: boolean;
  onDistribute: (tenantIds: string[]) => void;
}

export function DistributeTemplateDialog({
  open,
  onOpenChange,
  tenants,
  isDistributing,
  onDistribute,
}: DistributeTemplateDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Distribute Template</DialogTitle>
          <DialogDescription>
            Select institutions to receive this policy template
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ py: 2 }}>
          <Box component="p" sx={{ fontSize: '0.875rem', mb: 2 }}>
            Selected institutions will receive a copy of this template that they can apply.
          </Box>
          {tenants && tenants.length > 0 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {tenants.map((tenant) => (
                <label
                  key={tenant.id}
                  sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1, p: 1, borderRadius: 1, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
                >
                  <input
                    type="checkbox"
                    value={tenant.id}
                    aria-label={`Select tenant ${tenant.name}`}
                  />
                  <span>{tenant.name}</span>
                </label>
              ))}
            </Box>
          )}
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              // DOM query for checked state — needs React state refactor (SG-21 tracked)
              const checkedBoxes = document.querySelectorAll(
                'input[type="checkbox"]:checked'
              ) as NodeListOf<HTMLInputElement>;
              const tenantIds = Array.from(checkedBoxes).map((cb) => cb.value);
              onDistribute(tenantIds);
            }}
            disabled={isDistributing}
          >
            {isDistributing && (
              <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
            )}
            Distribute
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
