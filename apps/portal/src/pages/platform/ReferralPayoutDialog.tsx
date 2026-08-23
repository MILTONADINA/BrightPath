/**
 * Record Referral Payout dialog
 *
 * BrightPath cannot transfer partner commissions itself (no payout provider is
 * wired). This dialog therefore RECORDS a completed out-of-band transfer and
 * says so plainly — it never claims to have "processed" a payment.
 */

import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Alert from "@mui/material/Alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatReferralMoney, normalizeReferralCurrency } from "./referralPayout";

export interface PayoutDialogPartner {
  id: string;
  name: string;
  pending_payout: number;
  currency?: string | null;
}

export interface ReferralPayoutSubmission {
  amount: number;
  reference: string;
  method: string;
}

interface ReferralPayoutDialogProps {
  partner: PayoutDialogPartner;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (submission: ReferralPayoutSubmission) => void;
  isSaving?: boolean;
  /** Validation/settlement error from the caller, rendered inline. */
  error?: string | null;
}

export function ReferralPayoutDialog({
  partner,
  open,
  onOpenChange,
  onConfirm,
  isSaving = false,
  error = null,
}: ReferralPayoutDialogProps) {
  const [amount, setAmount] = useState(String(partner.pending_payout ?? 0));
  const [reference, setReference] = useState("");
  const [method, setMethod] = useState("Bank transfer");
  const currency = normalizeReferralCurrency(partner.currency);

  // Re-seed when a different partner's payout is opened.
  useEffect(() => {
    setAmount(String(partner.pending_payout ?? 0));
    setReference("");
    setMethod("Bank transfer");
  }, [partner.id, partner.pending_payout]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record payout — {partner.name}</DialogTitle>
        </DialogHeader>
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2, px: 3, py: 1 }}>
          <Alert severity="info">
            BrightPath does not transfer these funds. Complete the payment first,
            then record it here so the {formatReferralMoney(partner.pending_payout, currency)} pending
            balance moves to paid with its reference.
          </Alert>
          {error ? <Alert severity="error">{error}</Alert> : null}
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Label htmlFor="payout-amount">Amount ({currency ?? 'currency not recorded'})</Label>
            <Input
              id="payout-amount"
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Box>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Label htmlFor="payout-reference">Transfer reference</Label>
            <Input
              id="payout-reference"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="e.g. QK72HD8P1L"
            />
          </Box>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Label htmlFor="payout-method">Method</Label>
            <Input
              id="payout-method"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              placeholder="Bank transfer / M-Pesa B2C"
            />
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            disabled={isSaving || !currency}
            onClick={() =>
              onConfirm({ amount: Number(amount), reference, method })
            }
          >
            {isSaving ? "Recording..." : "Record payout"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
