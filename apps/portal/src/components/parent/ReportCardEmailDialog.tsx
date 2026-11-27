/**
 * Report Card Email Dialog
 * Allows parents to email report cards to a specified address
 */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import Box from "@mui/material/Box";

interface ReportCardEmailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedChildId: string | undefined;
  selectedTermId: string | undefined;
  studentName?: string;
  sendReportCardEmail: {
    mutateAsync: (params: {
      studentId: string;
      termId: string;
      recipientEmail: string;
      recipientName?: string;
    }) => Promise<unknown>;
    isPending: boolean;
  };
}

export function ReportCardEmailDialog({
  open,
  onOpenChange,
  selectedChildId,
  selectedTermId,
  studentName,
  sendReportCardEmail,
}: ReportCardEmailDialogProps) {
  const [emailAddress, setEmailAddress] = useState("");

  const handleEmailReportCard = async () => {
    if (!selectedChildId || !selectedTermId) {
      toast.error("Please select a child and term");
      return;
    }
    if (!emailAddress) {
      toast.error("Please enter an email address");
      return;
    }

    try {
      await sendReportCardEmail.mutateAsync({
        studentId: selectedChildId,
        termId: selectedTermId,
        recipientEmail: emailAddress,
        recipientName: studentName,
      });
      onOpenChange(false);
      setEmailAddress("");
    } catch {
      // Error is handled by the hook
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Email Report Card</DialogTitle>
          <DialogDescription>
            Send the report card to an email address
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ py: 2 }}>
          <Label htmlFor="email-address">Email Address</Label>
          <Input
            id="email-address"
            type="email"
            placeholder="parent@example.com"
            value={emailAddress}
            onChange={(e) => setEmailAddress(e.target.value)}
            sx={{ mt: 1 }}
          />
          <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
            The report card will be sent as a PDF attachment.
          </Box>
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => { void handleEmailReportCard(); }}
            disabled={sendReportCardEmail.isPending || !emailAddress}
          >
            {sendReportCardEmail.isPending ? "Sending..." : "Send Email"}
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
