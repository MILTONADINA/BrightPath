import { useState } from "react";
import CancelIcon from "@mui/icons-material/Cancel";
import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface LeaveDenialActionProps {
  disabled?: boolean;
  onDeny: (reason: string) => void;
}

export function LeaveDenialAction({ disabled, onDeny }: LeaveDenialActionProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const normalizedReason = reason.trim();

  const confirm = () => {
    if (!normalizedReason) return;
    onDeny(normalizedReason);
    setReason("");
    setOpen(false);
  };

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)} disabled={disabled}>
        <CancelIcon sx={{ mr: 1, height: 16, width: 16 }} />
        Deny
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Deny leave request</DialogTitle>
          </DialogHeader>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Label htmlFor="leave-denial-reason">Reason</Label>
            <Textarea
              id="leave-denial-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Explain why this request is being denied"
            />
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={confirm} disabled={!normalizedReason}>
              Confirm denial
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
