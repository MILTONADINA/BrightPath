/**
 * Send Invoice Reminder Component
 * Sends reminder notifications for overdue invoices
 * Matches specification: "Send Reminder" button on invoice detail page
 */

import { useState } from "react";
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
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { Mail, Loader2 } from "lucide-react";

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
  const queryClient = useQueryClient();

  const handleSend = async () => {
    setIsSending(true);
    try {
      // Get student and parent info
      const { data: student } = await supabase
        .from("students")
        .select(`
          profile_id,
          profiles!students_profile_id_fkey (
            id,
            full_name,
            phone,
            email
          )
        `)
        .eq("id", studentId)
        .single();

      if (!student) throw new Error("Student not found");

      const profile = student.profiles as {
        id: string;
        full_name: string;
        phone?: string;
        email?: string;
      };

      // Get parent contacts
      const { data: guardians } = await supabase
        .from("guardians")
        .select(`
          profile_id,
          profiles!guardians_profile_id_fkey (
            phone,
            email
          )
        `)
        .eq("student_id", studentId);

      const message = `Reminder: Invoice ${invoiceNumber} for ${profile.full_name} has a balance of ${balance.toLocaleString()} KES. Please make payment to avoid penalties.`;

      if (channel === "sms") {
        const phoneNumbers: string[] = [];
        if (profile.phone) phoneNumbers.push(profile.phone);
        guardians?.forEach((g) => {
          const guardianProfile = g.profiles as { phone?: string } | null;
          if (guardianProfile?.phone) phoneNumbers.push(guardianProfile.phone);
        });

        if (phoneNumbers.length === 0) {
          throw new Error("No phone numbers found for SMS");
        }

        const { error } = await supabase.functions.invoke("send-sms", {
          body: {
            tenant_id: (await supabase.auth.getUser()).data.user?.id
              ? (await supabase.from("profiles").select("tenant_id").eq("id", profile.id).single()).data?.tenant_id
              : null,
            to: phoneNumbers,
            message,
          },
        });

        if (error) throw error;
      } else if (channel === "whatsapp") {
        const phoneNumbers: string[] = [];
        if (profile.phone) phoneNumbers.push(profile.phone);
        guardians?.forEach((g) => {
          const guardianProfile = g.profiles as { phone?: string } | null;
          if (guardianProfile?.phone) phoneNumbers.push(guardianProfile.phone);
        });

        if (phoneNumbers.length === 0) {
          throw new Error("No phone numbers found for WhatsApp");
        }

        const { error } = await supabase.functions.invoke("send-whatsapp", {
          body: {
            tenant_id: (await supabase.auth.getUser()).data.user?.id
              ? (await supabase.from("profiles").select("tenant_id").eq("id", profile.id).single()).data?.tenant_id
              : null,
            to: phoneNumbers,
            message,
          },
        });

        if (error) throw error;
      } else {
        // Email
        const emails: string[] = [];
        if (profile.email) emails.push(profile.email);
        guardians?.forEach((g) => {
          const guardianProfile = g.profiles as { email?: string } | null;
          if (guardianProfile?.email) emails.push(guardianProfile.email);
        });

        if (emails.length === 0) {
          throw new Error("No email addresses found");
        }

        // Send email via notification system
        for (const email of emails) {
          const { data: recipientProfile } = await supabase
            .from("profiles")
            .select("id, tenant_id")
            .eq("email", email)
            .single();

          if (recipientProfile) {
            await supabase.from("notifications").insert({
              tenant_id: recipientProfile.tenant_id,
              recipient_id: recipientProfile.id,
              channel: "email",
              subject: `Reminder: Invoice ${invoiceNumber}`,
              body: message,
              status: "pending",
            });
          }
        }
      }

      // Update invoice metadata with reminder sent
      const { data: invoice } = await supabase
        .from("invoices")
        .select("metadata")
        .eq("id", invoiceId)
        .single();

      const metadata = (invoice?.metadata as Record<string, unknown>) || {};
      const reminders = (metadata.reminders_sent as number) || 0;

      await supabase
        .from("invoices")
        .update({
          metadata: {
            ...metadata,
            reminders_sent: reminders + 1,
            last_reminder_sent_at: new Date().toISOString(),
            last_reminder_channel: channel,
          },
        })
        .eq("id", invoiceId);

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
        <Mail className="h-4 w-4 mr-2" />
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

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Notification Channel</Label>
              <RadioGroup value={channel} onValueChange={(v) => setChannel(v as typeof channel)}>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="sms" id="sms" />
                  <Label htmlFor="sms" className="cursor-pointer">
                    SMS
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="whatsapp" id="whatsapp" />
                  <Label htmlFor="whatsapp" className="cursor-pointer">
                    WhatsApp
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="email" id="email" />
                  <Label htmlFor="email" className="cursor-pointer">
                    Email
                  </Label>
                </div>
              </RadioGroup>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={isSending}>
              Cancel
            </Button>
            <Button onClick={handleSend} disabled={isSending}>
              {isSending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Mail className="h-4 w-4 mr-2" />
                  Send Reminder
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

