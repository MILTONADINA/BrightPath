/**
 * WhatsApp Messaging Page
 * Send WhatsApp messages
 */

import WhatsAppIcon from "@mui/icons-material/WhatsApp";
import SendIcon from "@mui/icons-material/Send";
import CircularProgress from "@mui/material/CircularProgress";
import { useState } from "react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useWhatsApp } from "@/hooks/useWhatsApp";
import { useAuth } from "@/contexts/AuthContext";
import { WHATSAPP_CAPABILITY } from "@/lib/communication-channel-capabilities";

import Box from "@mui/material/Box";

export default function WhatsAppMessagingPage() {
  const { profile } = useAuth();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [message, setMessage] = useState("");
  const { sendWhatsApp, isLoading, isError, error } = useWhatsApp();

  const handleSend = () => {
    if (!phoneNumber || !message || !profile?.tenant_id) return;
    sendWhatsApp({
      tenant_id: profile.tenant_id,
      to: phoneNumber,
      message
    });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="WhatsApp Messaging" description="Send WhatsApp messages to guardians" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Provider</CardTitle>
            <WhatsAppIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>WhatsApp</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
            <SendIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent>
            {!WHATSAPP_CAPABILITY.available ? (
              <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>Not available yet</Badge>
            ) : isLoading ? (
              <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>Sending...</Badge>
            ) : isError ? (
              <Badge sx={{ bgcolor: 'error.light', color: 'error.main' }}>Error</Badge>
            ) : (
              <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Ready</Badge>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Characters</CardTitle>
            <WhatsAppIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{message.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Max Length</CardTitle>
            <WhatsAppIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>4096</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Send Message</CardTitle><CardDescription>Send a WhatsApp message</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {!WHATSAPP_CAPABILITY.available && (
            <Box role="status" sx={{ color: 'warning.main' }}>{WHATSAPP_CAPABILITY.reason}</Box>
          )}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Phone Number</Label>
            <Input 
              placeholder="e.g. 254712345678 (with country code)" 
              value={phoneNumber} 
              onChange={(e) => setPhoneNumber(e.target.value)}
              sx={{ maxWidth: 'md' }}
            />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Message</Label>
            <Textarea 
              placeholder="Enter your message..." 
              value={message} 
              onChange={(e) => setMessage(e.target.value)}
              rows={5}
            />
          </Box>
          {isError && error && (
            <Box sx={{ color: 'red.600', fontSize: '0.875rem' }}>Error: {error.message}</Box>
          )}
          <Button onClick={handleSend} disabled={!WHATSAPP_CAPABILITY.available || isLoading || !phoneNumber || !message} sx={{ bgcolor: 'success.main', '&:hover': { bgcolor: 'success.dark' } }}>
            {isLoading ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <WhatsAppIcon sx={{ height: 16, width: 16, mr: 1 }} />}
            Send via WhatsApp
          </Button>
        </CardContent>
      </Card>
    </Box>
  );
}
