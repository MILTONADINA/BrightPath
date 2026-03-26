import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import MailIcon from "@mui/icons-material/Mail";
import SendIcon from "@mui/icons-material/Send";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { toast } from "sonner";
import { upsertNotificationTemplate, sendTestNotification } from "@/lib/api/notifications";
import { useAuth } from "@/contexts/AuthContext";
import { Box } from "@mui/material";

const TEMPLATE_TYPES = [
  { id: "subscription-invoice", name: "New Invoice", description: "Sent when a new invoice is generated" },
  { id: "payment-received", name: "Payment Receipt", description: "Sent when payment is received" },
  { id: "invoice-reminder", name: "Payment Reminder", description: "Sent for overdue invoices" },
];

const DEFAULT_TEMPLATES = {
  "subscription-invoice": `Dear {{organizationName}},

A new subscription invoice has been generated for your account.

Invoice Number: {{invoiceNumber}}
Amount Due: {{currency}} {{totalAmount}}
Due Date: {{dueDate}}

Please ensure payment is made by the due date to avoid service interruption.

View Invoice: {{invoiceUrl}}

Thank you for your business!`,

  "payment-received": `Dear {{organizationName}},

We have successfully received your payment. Thank you!

Invoice Number: {{invoiceNumber}}
Payment Amount: {{currency}} {{paymentAmount}}
Payment Method: {{paymentMethod}}
Payment Reference: {{paymentReference}}
Remaining Balance: {{currency}} {{remainingBalance}}

This is your payment receipt. Please keep it for your records.`,

  "invoice-reminder": `Dear {{organizationName}},

This is a reminder that payment for the following invoice is {{#if daysPastDue}}{{daysPastDue}} days overdue{{else}}due soon{{/if}}.

Invoice Number: {{invoiceNumber}}
Amount Due: {{currency}} {{totalAmount}}
Due Date: {{dueDate}}

Please make payment as soon as possible to maintain uninterrupted service.

Pay Now: {{invoiceUrl}}

If you have already made this payment, please disregard this reminder.`,
};

export function EmailTemplateManager() {
  const { profile } = useAuth();
  const [selectedTemplate, setSelectedTemplate] = useState("subscription-invoice");
  const [templates, setTemplates] = useState(DEFAULT_TEMPLATES);
  const [testEmail, setTestEmail] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);

  const handleSave = async () => {
    if (!profile?.tenant_id) {
      toast.error("No tenant found");
      return;
    }

    setIsSaving(true);
    try {
      const template = templates[selectedTemplate as keyof typeof templates];
      const templateName = TEMPLATE_TYPES.find(t => t.id === selectedTemplate)?.name || selectedTemplate;

      await upsertNotificationTemplate({
        name: templateName,
        channel: "email",
        subject: templateName,
        body: template,
      });

      toast.success("Template saved successfully");
    } catch (error: unknown) {
      toast.error(`Failed to save template: ${(error instanceof Error ? error.message : String(error))}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendTest = async () => {
    if (!testEmail) {
      toast.error("Please enter a test email address");
      return;
    }

    setIsSendingTest(true);
    try {
      const template = templates[selectedTemplate as keyof typeof templates];
      const testContent = template
        .replace(/\{\{organizationName\}\}/g, "Test Organization")
        .replace(/\{\{invoiceNumber\}\}/g, "TEST-001")
        .replace(/\{\{currency\}\}/g, "KES")
        .replace(/\{\{totalAmount\}\}/g, "1,000.00")
        .replace(/\{\{paymentAmount\}\}/g, "1,000.00")
        .replace(/\{\{paymentMethod\}\}/g, "M-Pesa")
        .replace(/\{\{paymentReference\}\}/g, "TEST-REF-123")
        .replace(/\{\{remainingBalance\}\}/g, "0.00")
        .replace(/\{\{dueDate\}\}/g, new Date().toLocaleDateString())
        .replace(/\{\{invoiceUrl\}\}/g, "https://example.com/invoice")
        .replace(/\{\{#if daysPastDue\}\}.*?\{\{\/if\}\}/g, "")
        .replace(/\{\{daysPastDue\}\}/g, "0");
      
      const templateName = TEMPLATE_TYPES.find(t => t.id === selectedTemplate)?.name || selectedTemplate;
      
      await sendTestNotification({
        channel: "email",
        subject: `Test: ${templateName}`,
        body: testContent,
      });
      
      toast.success(`Test email queued for ${testEmail}. Check your email inbox shortly.`);
    } catch (error: unknown) {
      toast.error(`Failed to queue test email: ${(error instanceof Error ? error.message : String(error))}`);
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleReset = () => {
    setTemplates({ ...DEFAULT_TEMPLATES });
    toast.success("Template reset to default");
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>Email Templates</CardTitle>
            <CardDescription>Customize automated email notifications</CardDescription>
          </div>
          <MailIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
        </Box>
      </CardHeader>

      <CardContent>
        <Tabs value={selectedTemplate} onValueChange={setSelectedTemplate}>
          <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(3, 1fr)' }}>
            {TEMPLATE_TYPES.map((type) => (
              <TabsTrigger key={type.id} value={type.id}>
                {type.name}
              </TabsTrigger>
            ))}
          </TabsList>

          {TEMPLATE_TYPES.map((type) => (
            <TabsContent key={type.id} value={type.id} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ p: 1.5, bgcolor: 'grey.100', borderRadius: 2, fontSize: '0.875rem' }}>
                <Box sx={{ fontWeight: 500, mb: 0.5 }}>{type.name}</Box>
                <Box sx={{ color: 'text.secondary' }}>{type.description}</Box>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Email Template</Label>
                <Textarea
                  value={templates[type.id as keyof typeof templates]}
                  onChange={(e) =>
                    setTemplates({
                      ...templates,
                      [type.id]: e.target.value,
                    })
                  }
                  rows={15}
                  sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}
                />
                <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  Available variables: {'{{organizationName}}'}, {'{{invoiceNumber}}'}, {'{{totalAmount}}'}, {'{{dueDate}}'}, {'{{currency}}'}
                </Box>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Send Test Email</Label>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <input
                    type="email"
                    placeholder="test@example.com"
                    aria-label="Test email address"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    sx={{ flex: 1, px: 1.5, py: 1, border: 1, borderColor: 'divider', borderRadius: 1 }}
                  />
                  <Button onClick={handleSendTest} variant="outline" disabled={isSendingTest}>
                    <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    {isSendingTest ? "Sending..." : "Send Test"}
                  </Button>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', gap: 1, pt: 2 }}>
                <Button onClick={handleSave} disabled={isSaving}>
                  {isSaving ? "Saving..." : "Save Template"}
                </Button>
                <Button variant="outline" onClick={handleReset}>
                  Reset to Default
                </Button>
              </Box>
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}
