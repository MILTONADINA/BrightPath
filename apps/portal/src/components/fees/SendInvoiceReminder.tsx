/**
 * Send Invoice Reminder Component
 * Sends reminder notifications for overdue invoices
 * Matches specification: "Send Reminder" button on invoice detail page
 */

import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import MailIcon from "@mui/icons-material/Mail";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/hooks/useToast";
import { backendApi } from "@/lib/backend-api";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { Box } from "@mui/material";

interface SendInvoiceReminderProps {
  invoiceId: string;
  studentId: string;
  invoiceNumber: string;
  balance: number;
}

export function SendInvoiceReminder({
  invoiceId,
  studentId,
  invoiceNumber,
  balance,
}: SendInvoiceReminderProps) {
  const [open, setOpen] = useState(false);
  const [channel, setChannel] = useState<"sms" | "whatsapp" | "email">("sms");
  const [isSending, setIsSending] = useState(false);
  const { toast } = useToast();
  const { profile: userProfile } = useAuth();
  const queryClient = useQueryClient();

  const handleSend = async () => {
    setIsSending(true);
    try {
      // Get student and parent info via API
      const { data: student } = await backendApi.get(`/students/${studentId}`);
      if (!student) throw new Error("Student not found");

      const profile = student.profiles as {
        id: string;
        full_name: string;
        phone?: string;
        email?: string;
        tenant_id?: string;
      };

      // Get parent contacts via API
      const { data: guardians } = await backendApi.get('/guardians', {
        params: { student_id: studentId }
      });

      const message = `Reminder: Invoice ${invoiceNumber} for ${profile.full_name} has a balance of ${balance.toLocaleString()} KES. Please make payment to avoid penalties.`;

      if (channel === "sms") {
        const phoneNumbers: string[] = [];
        if (profile.phone) phoneNumbers.push(profile.phone);
        guardians?.forEach((g: { profiles: { phone?: string } | null }) => {
          const guardianProfile = g.profiles;
          if (guardianProfile?.phone) phoneNumbers.push(guardianProfile.phone);
        });

        if (phoneNumbers.length === 0) {
          throw new Error("No phone numbers found for SMS");
        }

        // send-sms takes a singular `phone_number` (not a `to` array) and binds
        // tenant from the authenticated caller, so invoke once per recipient.
        // Promise.allSettled so one bad number doesn't abort the rest.
        const results = await Promise.allSettled(
          phoneNumbers.map((phone) =>
            invokeEdgeFunction("send-sms", { phone_number: phone, message })
          )
        );
        if (results.every((r) => r.status === "rejected")) {
          throw new Error("Failed to send SMS to any recipient");
        }
      } else if (channel === "whatsapp") {
        const phoneNumbers: string[] = [];
        if (profile.phone) phoneNumbers.push(profile.phone);
        guardians?.forEach((g: { profiles: { phone?: string } | null }) => {
          const guardianProfile = g.profiles;
          if (guardianProfile?.phone) phoneNumbers.push(guardianProfile.phone);
        });

        if (phoneNumbers.length === 0) {
          throw new Error("No phone numbers found for WhatsApp");
        }

        await invokeEdgeFunction("send-whatsapp", {
          tenant_id: profile.tenant_id || userProfile?.tenant_id,
          to: phoneNumbers,
          message,
        });
      } else {
        // Email - collect all emails and send via API
        const emails: string[] = [];
        if (profile.email) emails.push(profile.email);
        guardians?.forEach((g: { profiles: { email?: string } | null }) => {
          const guardianProfile = g.profiles;
          if (guardianProfile?.email) emails.push(guardianProfile.email);
        });

        if (emails.length === 0) {
          throw new Error("No email addresses found");
        }

        // Send reminder via API (handles notifications creation and invoice update)
        await backendApi.post(`/finance/invoices/${invoiceId}/send-reminder`, {
          channel: 'email',
          message,
          emails,
          subject: `Reminder: Invoice ${invoiceNumber}`,
          tenantId: profile.tenant_id || userProfile?.tenant_id,
        });
      }

      // For SMS/WhatsApp, update invoice metadata via API
      if (channel !== 'email') {
        await backendApi.post(`/finance/invoices/${invoiceId}/send-reminder`, {
          channel,
          message,
          tenantId: profile.tenant_id || userProfile?.tenant_id,
        });
      }

      queryClient.invalidateQueries({ queryKey: ["invoice", invoiceId] });

      toast({
        title: "Reminder sent",
        description: `Reminder sent via ${channel.toUpperCase()} to ${channel === "email" ? "email addresses" : "phone numbers"}.`,
      });

      setOpen(false);
    } catch (error: unknown) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to send reminder:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to send reminder",
        variant: "destructive",
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <MailIcon sx={{ height: 16, width: 16, mr: 1 }} />
        Send Reminder
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send Invoice Reminder</DialogTitle>
            <DialogDescription>
              Send a reminder notification for invoice {invoiceNumber} (Balance: {balance.toLocaleString()} KES)
            </DialogDescription>
          </DialogHeader>

          <Box sx={{ py: 2 }}>
            <Label>Send reminder via:</Label>
            <RadioGroup
              value={channel}
              onValueChange={(v) => setChannel(v as "sms" | "whatsapp" | "email")}
              sx={{ mt: 1, display: 'flex', flexDirection: 'column', gap: 1 }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
                <RadioGroupItem value="sms" id="sms" />
                <Label htmlFor="sms">SMS</Label>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
                <RadioGroupItem value="whatsapp" id="whatsapp" />
                <Label htmlFor="whatsapp">WhatsApp</Label>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
                <RadioGroupItem value="email" id="email" />
                <Label htmlFor="email">Email</Label>
              </Box>
            </RadioGroup>
          </Box>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSend} disabled={isSending}>
              {isSending && <CircularProgress size={16} sx={{ mr: 1 }} />}
              Send Reminder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
