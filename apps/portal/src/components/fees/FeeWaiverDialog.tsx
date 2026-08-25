import { useState } from "react";
import SaveIcon from "@mui/icons-material/Save";
import PaymentsIcon from "@mui/icons-material/Payments";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/useToast";
import { Box } from "@mui/material";
import { formatStoredFeeMoney } from "@/lib/fee-currency";
import { subtractExactMoney } from "@/lib/exact-money";

type WaiverType = "partial" | "full";

interface FeeWaiverDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceId?: string;
  studentName?: string;
  totalAmount?: string;
  currency?: string | null;
}

export function FeeWaiverDialog({
  open,
  onOpenChange,
  studentName,
  totalAmount = "0.00",
  currency,
}: FeeWaiverDialogProps) {
  const { toast } = useToast();
  const [waiverType, setWaiverType] = useState<WaiverType>("partial");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  const handleSubmit = () => {
    if (!reason.trim()) {
      toast({
        title: "Reason required",
        description: "Please provide a reason for the waiver",
        variant: "destructive",
      });
      return;
    }

    if (waiverType === "partial" && !amount) {
      toast({
        title: "Amount required",
        description: "Please specify the waiver amount",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Waiver applied",
      description: `Fee waiver has been applied for ${studentName}`,
    });

    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PaymentsIcon sx={{ height: 20, width: 20 }} />
            Apply Fee Waiver
          </DialogTitle>
          <DialogDescription>
            Grant a fee waiver or reduction for {studentName}
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="waiver-type">Waiver Type</Label>
            <Select value={waiverType} onValueChange={(v) => setWaiverType(v as WaiverType)}>
              <SelectTrigger id="waiver-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="partial">Partial Waiver</SelectItem>
                <SelectItem value="full">Full Waiver</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          {waiverType === "partial" && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="amount">Waiver Amount</Label>
              <Input
                id="amount"
                type="number"
                placeholder="Enter amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                max={totalAmount}
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                Maximum: {formatStoredFeeMoney(totalAmount, currency)}
              </Box>
            </Box>
          )}

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="reason">Reason for Waiver</Label>
            <Textarea
              id="reason"
              placeholder="Provide a detailed reason for this waiver..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={4}
            />
          </Box>

          <Box sx={{ p: 1.5, bgcolor: 'grey.100', borderRadius: 2 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Summary</Box>
            <Box sx={{ mt: 1, display: 'flex', flexDirection: 'column', gap: 0.5, fontSize: '0.875rem' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Box component="span" sx={{ color: 'text.secondary' }}>Original Amount:</Box>
                <Box component="span" sx={{ fontWeight: 500 }}>{formatStoredFeeMoney(totalAmount, currency)}</Box>
              </Box>
              {waiverType === "partial" && amount && (
                <>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Waiver Amount:</Box>
                    <Box component="span" sx={{ fontWeight: 500, color: 'error.main' }}>
                      - {formatStoredFeeMoney(amount, currency)}
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 1, borderTop: 1, borderColor: 'divider' }}>
                    <Box component="span" sx={{ fontWeight: 600 }}>New Amount:</Box>
                    <Box component="span" sx={{ fontWeight: 700 }}>
                      {formatStoredFeeMoney(subtractExactMoney(totalAmount, amount), currency)}
                    </Box>
                  </Box>
                </>
              )}
              {waiverType === "full" && (
                <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 1, borderTop: 1, borderColor: 'divider' }}>
                  <Box component="span" sx={{ fontWeight: 600 }}>New Amount:</Box>
                  <Box component="span" sx={{ fontWeight: 700 }}>{formatStoredFeeMoney(0, currency)}</Box>
                </Box>
              )}
            </Box>
          </Box>
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit}>
            <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Apply Waiver
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
