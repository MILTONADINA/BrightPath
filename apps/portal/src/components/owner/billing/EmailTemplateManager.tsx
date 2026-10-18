import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import MailIcon from "@mui/icons-material/Mail";
import SendIcon from "@mui/icons-material/Send";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { fetchNotificationTemplates, upsertNotificationTemplate, sendTestNotification } from "@/lib/api/notifications";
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
  const [isSaving, setIsSaving] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [usingDefault, setUsingDefault] = useState<Record<string, boolean>>({});
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setLoadError(null);
    fetchNotificationTemplates()
      .then((rows) => {
        if (!active) return;
        const next = { ...DEFAULT_TEMPLATES };
        const defaults: Record<string, boolean> = {};
        for (const type of TEMPLATE_TYPES) {
          const stored = rows.find((row) => row.name === type.name && row.channel.includes("email"));
          if (stored) next[type.id as keyof typeof next] = stored.body;
          else defaults[type.id] = true;
        }
        setTemplates(next);
        setUsingDefault(defaults);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : "Templates could not be loaded");
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [reloadToken]);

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

      const inbox = profile?.email ? `your inbox (${profile.email})` : "your inbox";
      toast.success(`Test email queued to ${inbox}. Check shortly.`);
    } catch (error: unknown) {
      toast.error(`Failed to queue test email: ${(error instanceof Error ? error.message : String(error))}`);
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleReset = () => {
    setTemplates((current) => ({ ...current, [selectedTemplate]: DEFAULT_TEMPLATES[selectedTemplate as keyof typeof DEFAULT_TEMPLATES] }));
    setUsingDefault((current) => ({ ...current, [selectedTemplate]: true }));
    toast.success("Editor reset to the platform default. Save to persist it.");
  };

  if (isLoading) {
    return <Card><CardHeader><CardTitle>Email Templates</CardTitle></CardHeader><CardContent role="status">Loading templates…</CardContent></Card>;
  }

  if (loadError) {
    return (
      <Card><CardHeader><CardTitle>Email Templates</CardTitle></CardHeader>
        <CardContent role="alert" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Box>Saved email templates could not be loaded. Platform defaults will not be written over them.</Box>
          <Box sx={{ color: "text.secondary" }}>{loadError}</Box>
          <Button variant="outline" onClick={() => setReloadToken((token) => token + 1)}>Retry</Button>
          <Button disabled>Save Template</Button>
        </CardContent>
      </Card>
    );
  }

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
                {usingDefault[type.id] && (
                  <Box sx={{ color: 'warning.dark', mt: 0.5 }}>Platform default — not yet customized</Box>
                )}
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
                <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  Sends a test of this template to your own inbox
                  {profile?.email ? ` (${profile.email})` : ''}.
                </Box>
                <Box sx={{ display: 'flex' }}>
                  <Button onClick={() => { void handleSendTest(); /* handleSendTest catches its own errors */ }} variant="outline" disabled={isSendingTest}>
                    <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    {isSendingTest ? "Sending..." : "Send Test to Me"}
                  </Button>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', gap: 1, pt: 2 }}>
                <Button onClick={() => { void handleSave(); /* handleSave catches its own errors */ }} disabled={isSaving || !!loadError}>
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
