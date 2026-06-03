/**
 * Trade List - Form Dialog & Delete Confirmation Dialog
 */

import AddIcon from "@mui/icons-material/Add";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Box } from "@mui/material";

const MAX_CODE_LENGTH = 10;

interface TradeFormData {
  name: string;
  code: string;
  trade_category: string;
}

interface FormErrors {
  name?: string;
  code?: string;
}

interface TradeFormDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  editingTradeName: string | null;
  formData: TradeFormData;
  formErrors: FormErrors;
  isMutating: boolean;
  onOpenCreate: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onInputChange: (field: keyof TradeFormData, value: string) => void;
  onClose: () => void;
}

export function TradeFormDialog({
  isOpen,
  onOpenChange,
  editingTradeName,
  formData,
  formErrors,
  isMutating,
  onOpenCreate,
  onSubmit,
  onInputChange,
  onClose,
}: TradeFormDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); else onOpenChange(true); }}>
      <DialogTrigger asChild>
        <Button onClick={onOpenCreate}>
          <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Add Trade
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editingTradeName ? "Edit Trade" : "Add New Trade"}</DialogTitle>
        </DialogHeader>
        <Box component="form" onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="trade-name">Trade Name</Label>
            <Input
              id="trade-name"
              value={formData.name}
              onChange={e => onInputChange("name", e.target.value)}
              placeholder="e.g., Electrical Installation"
              aria-invalid={!!formErrors.name}
              aria-describedby={formErrors.name ? "name-error" : undefined}
            />
            {formErrors.name && (
              <Box component="p" id="name-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                {formErrors.name}
              </Box>
            )}
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="trade-code">Code</Label>
            <Input
              id="trade-code"
              value={formData.code}
              onChange={e => onInputChange("code", e.target.value.toUpperCase())}
              placeholder="e.g., EI"
              maxLength={MAX_CODE_LENGTH}
              aria-invalid={!!formErrors.code}
              aria-describedby={formErrors.code ? "code-error" : undefined}
            />
            {formErrors.code && (
              <Box component="p" id="code-error" sx={{ fontSize: '0.875rem', color: 'error.main' }} role="alert">
                {formErrors.code}
              </Box>
            )}
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="trade-category">Category (Optional)</Label>
            <Input
              id="trade-category"
              value={formData.trade_category}
              onChange={e => onInputChange("trade_category", e.target.value)}
              placeholder="e.g., Construction, Manufacturing"
            />
          </Box>
          <Button
            type="submit"
            sx={{ width: '100%' }}
            disabled={isMutating}
          >
            {isMutating ? "Saving..." : (editingTradeName ? "Update Trade" : "Create Trade")}
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
}

interface DeleteTradeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tradeName: string;
  isDeleting: boolean;
  onConfirm: () => void;
}

export function DeleteTradeDialog({ open, onOpenChange, tradeName, isDeleting, onConfirm }: DeleteTradeDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirm Deletion</DialogTitle>
          <DialogDescription>
            Are you sure you want to delete <strong>{tradeName}</strong>?
            This action cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            aria-label="Cancel deletion"
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? "Deleting..." : "Delete Trade"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
