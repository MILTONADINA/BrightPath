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
import { useTranslation } from "react-i18next";

export default function WhatsAppMessagingPage() {
  const { t } = useTranslation('pages');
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
    <div className="space-y-6">
      <PageHeader title="WhatsApp Messaging" description="Send WhatsApp messages to guardians" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Provider</CardTitle>
            <WhatsAppIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">WhatsApp</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            <SendIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Badge className="bg-yellow-100 text-yellow-800">Sending...</Badge>
            ) : isError ? (
              <Badge className="bg-red-100 text-red-800">Error</Badge>
            ) : (
              <Badge className="bg-green-100 text-green-800">Ready</Badge>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Characters</CardTitle>
            <WhatsAppIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{message.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Max Length</CardTitle>
            <WhatsAppIcon className="h-4 w-4 text-gray-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">4096</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Send Message</CardTitle><CardDescription>Send a WhatsApp message</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Phone Number</Label>
            <Input 
              placeholder="e.g. 254712345678 (with country code)" 
              value={phoneNumber} 
              onChange={(e) => setPhoneNumber(e.target.value)}
              className="max-w-md"
            />
          </div>
          <div className="space-y-2">
            <Label>Message</Label>
            <Textarea 
              placeholder="Enter your message..." 
              value={message} 
              onChange={(e) => setMessage(e.target.value)}
              rows={5}
            />
          </div>
          {isError && error && (
            <div className="text-red-600 text-sm">Error: {error.message}</div>
          )}
          <Button onClick={handleSend} disabled={isLoading || !phoneNumber || !message} className="bg-green-600 hover:bg-green-700">
            {isLoading ? <CircularProgress className="h-4 w-4 mr-2" /> : <WhatsAppIcon className="h-4 w-4 mr-2" />}
            Send via WhatsApp
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
