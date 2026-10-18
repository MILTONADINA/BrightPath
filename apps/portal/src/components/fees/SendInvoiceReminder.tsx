/**
 * Send Invoice Reminder Component
 * Sends reminder notifications for overdue invoices
 * Matches specification: "Send Reminder" button on invoice detail page
 */

import { useRef, useState } from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import MailIcon from '@mui/icons-material/Mail';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useToast } from '@/hooks/useToast';
import { backendApi } from '@/lib/backend-api';
import { useQueryClient } from '@tanstack/react-query';
import { Box } from '@mui/material';
import { formatStoredFeeMoney } from '@/lib/fee-currency';

interface SendInvoiceReminderProps {
  invoiceId: string;
  studentId: string;
  invoiceNumber: string;
  balance: string;
  currency?: string | null;
}

export function SendInvoiceReminder({
  invoiceId,
  invoiceNumber,
  balance,
  currency,
}: SendInvoiceReminderProps) {
  const [open, setOpen] = useState(false);
  const [channel, setChannel] = useState<'sms' | 'whatsapp' | 'email'>('sms');
  const [isSending, setIsSending] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const logicalDispatchKeys = useRef(new Map<string, string>());

  const handleSend = async () => {
    setIsSending(true);
    const logicalRequest = `${invoiceId}:${channel}`;
    const requestId =
      logicalDispatchKeys.current.get(logicalRequest) ?? crypto.randomUUID();
    logicalDispatchKeys.current.set(logicalRequest, requestId);
    try {
      const { data: outcome } = await backendApi.post<{
        success: boolean;
        message?: string;
      }>(
        `/finance/invoices/${invoiceId}/send-reminder`,
        { channel },
        {
          headers: {
            'x-idempotency-key': `invoice-reminder:${invoiceId}:${channel}:${requestId}`,
          },
        }
      );
      if (!outcome?.success) {
        throw new Error(outcome?.message || 'Failed to send reminder');
      }

      await queryClient.invalidateQueries({ queryKey: ['invoice', invoiceId] });

      toast({
        title: 'Reminder sent',
        description: `Invoice reminder delivered via ${channel.toUpperCase()}.`,
      });

      logicalDispatchKeys.current.delete(logicalRequest);
      setOpen(false);
    } catch (error: unknown) {
      const { prodConsole } = await import('@/lib/production-logger');
      prodConsole.error('Failed to send reminder:', error);
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to send reminder',
        variant: 'destructive',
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

      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          setOpen(nextOpen);
          if (!nextOpen) logicalDispatchKeys.current.clear();
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Send Invoice Reminder</DialogTitle>
            <DialogDescription>
              Send a reminder notification for invoice {invoiceNumber} (Balance:{' '}
              {/* INV-MONEY-001: the reminder uses this invoice row's unit, never a KES literal. */}
              {formatStoredFeeMoney(balance, currency)})
            </DialogDescription>
          </DialogHeader>

          <Box sx={{ py: 2 }}>
            <Label>Send reminder via:</Label>
            <RadioGroup
              value={channel}
              onValueChange={(v) => setChannel(v as 'sms' | 'whatsapp' | 'email')}
              sx={{ mt: 1, display: 'flex', flexDirection: 'column', gap: 1 }}
            >
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  flexDirection: 'row',
                  gap: 1,
                }}
              >
                <RadioGroupItem value="sms" id="sms" />
                <Label htmlFor="sms">SMS</Label>
              </Box>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  flexDirection: 'row',
                  gap: 1,
                }}
              >
                <RadioGroupItem value="whatsapp" id="whatsapp" />
                <Label htmlFor="whatsapp">WhatsApp</Label>
              </Box>
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  flexDirection: 'row',
                  gap: 1,
                }}
              >
                <RadioGroupItem value="email" id="email" />
                <Label htmlFor="email">Email</Label>
              </Box>
            </RadioGroup>
          </Box>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => { void handleSend(); }} disabled={isSending}>
              {isSending && <CircularProgress size={16} sx={{ mr: 1 }} />}
              Send Reminder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
