/**
 * V1 manual payments are recorded as settlements (FIRST_SCHOOL_PORTAL_V1 row 38
 * BP-FIN-MANUAL-SETTLEMENT-001): POST /finance/settlements/manual with an
 * intent, receipt/reference and evidence. The legacy POST /finance/payments
 * writer refuses (RELEASE.OPERATION.DISABLED, INV-CONTRACT-032 B4), so the
 * invoice screens no longer post to it; they hand off to the settlement screen.
 */
import { useNavigate } from "react-router-dom";
import { Box } from "@mui/material";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export const SETTLEMENT_ENTRY_PATH = "/finance/adjustments/settlements/new";

export interface SettlementHandoffDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceNumber?: string;
}

export function SettlementHandoffDialog({ open, onOpenChange, invoiceNumber }: SettlementHandoffDialogProps) {
  const navigate = useNavigate();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record a payment</DialogTitle>
          <DialogDescription>
            Cash and bank payments are recorded as settlements, with the receipt or bank
            reference and evidence, then allocated to invoices
            {invoiceNumber ? ` such as ${invoiceNumber}` : ""}.
          </DialogDescription>
        </DialogHeader>
        <Box component="p" sx={{ fontSize: "0.875rem", color: "text.secondary" }}>
          The settlement screen keeps one record per payment, so a retry never records it twice.
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            onClick={() => {
              onOpenChange(false);
              void navigate(SETTLEMENT_ENTRY_PATH); // void: router navigation does not reject unhandled
            }}
          >
            Record settlement
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
