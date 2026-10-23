import { useState } from "react";
import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/** Matches the backend DAYS format: up to 4 digits and 2 decimals. */
const DAYS = /^\d{1,4}(\.\d{1,2})?$/;

interface LeavePartialActionProps {
  disabled?: boolean;
  onPartial: (approvedDays: string, reason: string) => void;
}

export function LeavePartialAction({ disabled, onPartial }: LeavePartialActionProps) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState("");
  const [reason, setReason] = useState("");
  const normalizedDays = days.trim();
  const normalizedReason = reason.trim();
  const valid = DAYS.test(normalizedDays) && Number(normalizedDays) > 0 && !!normalizedReason;

  const confirm = () => {
    if (!valid) return;
    onPartial(normalizedDays, normalizedReason);
    setDays("");
    setReason("");
    setOpen(false);
  };

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)} disabled={disabled}>
        Approve partially
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve fewer days</DialogTitle>
          </DialogHeader>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Label htmlFor="leave-partial-days">Days granted</Label>
            <Input
              id="leave-partial-days"
              inputMode="decimal"
              value={days}
              onChange={(event) => setDays(event.target.value)}
              placeholder="e.g. 2 or 2.5"
            />
            <Label htmlFor="leave-partial-reason">Reason</Label>
            <Textarea
              id="leave-partial-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Explain why fewer days are granted"
            />
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={confirm} disabled={!valid}>Confirm partial approval</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
