import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { Mail, Send } from "lucide-react";
import { toast } from "sonner";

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
  const [selectedTemplate, setSelectedTemplate] = useState("subscription-invoice");
  const [templates, setTemplates] = useState(DEFAULT_TEMPLATES);
  const [testEmail, setTestEmail] = useState("");

  const handleSave = () => {
    // In production, save to database
    toast.success("Template saved successfully");
  };

  const handleSendTest = () => {
    if (!testEmail) {
      toast.error("Please enter a test email address");
      return;
    }
    // In production, send test email
    toast.success(`Test email sent to ${testEmail}`);
  };

  const handleReset = () => {
    setTemplates({ ...DEFAULT_TEMPLATES });
    toast.success("Template reset to default");
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Email Templates</CardTitle>
            <CardDescription>Customize automated email notifications</CardDescription>
          </div>
          <Mail className="h-5 w-5 text-muted-foreground" />
        </div>
      </CardHeader>

      <CardContent>
        <Tabs value={selectedTemplate} onValueChange={setSelectedTemplate}>
          <TabsList className="grid w-full grid-cols-3">
            {TEMPLATE_TYPES.map((type) => (
              <TabsTrigger key={type.id} value={type.id}>
                {type.name}
              </TabsTrigger>
            ))}
          </TabsList>

          {TEMPLATE_TYPES.map((type) => (
            <TabsContent key={type.id} value={type.id} className="space-y-4">
              <div className="p-3 bg-muted rounded-lg text-sm">
                <div className="font-medium mb-1">{type.name}</div>
                <div className="text-muted-foreground">{type.description}</div>
              </div>

              <div className="space-y-2">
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
                  className="font-mono text-sm"
                />
                <div className="text-xs text-muted-foreground">
                  Available variables: {'{{organizationName}}'}, {'{{invoiceNumber}}'}, {'{{totalAmount}}'}, {'{{dueDate}}'}, {'{{currency}}'}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Send Test Email</Label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    placeholder="test@example.com"
                    aria-label="Test email address"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    className="flex-1 px-3 py-2 border rounded-md"
                  />
                  <Button onClick={handleSendTest} variant="outline">
                    <Send className="mr-2 h-4 w-4" />
                    Send Test
                  </Button>
                </div>
              </div>

              <div className="flex gap-2 pt-4">
                <Button onClick={handleSave}>Save Template</Button>
                <Button variant="outline" onClick={handleReset}>
                  Reset to Default
                </Button>
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </CardContent>
    </Card>
  );
}
