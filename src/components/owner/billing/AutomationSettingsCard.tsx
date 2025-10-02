import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Settings, Save } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export function AutomationSettingsCard() {
  const [settings, setSettings] = useState({
    autoGenerateInvoices: true,
    autoDunning: true,
    sendInvoiceEmails: true,
    sendPaymentReceipts: true,
    sendReminders: true,
    reminderDays: [1, 7, 14],
    overdueThreshold: 30,
    gracePeriodDays: 3,
  });

  const handleSave = () => {
    // In a real implementation, this would save to the database
    toast.success("Automation settings saved");
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Billing Automation</CardTitle>
            <CardDescription>Configure automated billing processes</CardDescription>
          </div>
          <Settings className="h-5 w-5 text-muted-foreground" />
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Auto-generate Monthly Invoices</Label>
              <div className="text-sm text-muted-foreground">
                Automatically create invoices on the 1st of each month
              </div>
            </div>
            <Switch
              checked={settings.autoGenerateInvoices}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, autoGenerateInvoices: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Enable Dunning Process</Label>
              <div className="text-sm text-muted-foreground">
                Automatically manage overdue invoice reminders
              </div>
            </div>
            <Switch
              checked={settings.autoDunning}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, autoDunning: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Send Invoice Notification Emails</Label>
              <div className="text-sm text-muted-foreground">
                Email customers when new invoices are generated
              </div>
            </div>
            <Switch
              checked={settings.sendInvoiceEmails}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, sendInvoiceEmails: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Send Payment Receipts</Label>
              <div className="text-sm text-muted-foreground">
                Email customers when payments are received
              </div>
            </div>
            <Switch
              checked={settings.sendPaymentReceipts}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, sendPaymentReceipts: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Send Payment Reminders</Label>
              <div className="text-sm text-muted-foreground">
                Email customers about upcoming and overdue payments
              </div>
            </div>
            <Switch
              checked={settings.sendReminders}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, sendReminders: checked })
              }
            />
          </div>
        </div>

        <div className="pt-4 border-t space-y-4">
          <div className="space-y-2">
            <Label>Reminder Schedule (days after due date)</Label>
            <div className="flex gap-2">
              <Input
                type="text"
                value={settings.reminderDays.join(", ")}
                onChange={(e) => {
                  const days = e.target.value
                    .split(",")
                    .map((d) => parseInt(d.trim()))
                    .filter((d) => !isNaN(d));
                  setSettings({ ...settings, reminderDays: days });
                }}
                placeholder="1, 7, 14"
              />
            </div>
            <div className="text-xs text-muted-foreground">
              Comma-separated list of days (e.g., 1, 7, 14)
            </div>
          </div>

          <div className="space-y-2">
            <Label>Overdue Threshold (days)</Label>
            <Input
              type="number"
              value={settings.overdueThreshold}
              onChange={(e) =>
                setSettings({ ...settings, overdueThreshold: parseInt(e.target.value) })
              }
              min={1}
            />
            <div className="text-xs text-muted-foreground">
              Mark invoices as overdue after this many days past due date
            </div>
          </div>

          <div className="space-y-2">
            <Label>Grace Period (days)</Label>
            <Input
              type="number"
              value={settings.gracePeriodDays}
              onChange={(e) =>
                setSettings({ ...settings, gracePeriodDays: parseInt(e.target.value) })
              }
              min={0}
            />
            <div className="text-xs text-muted-foreground">
              Days before service suspension after invoice becomes overdue
            </div>
          </div>
        </div>

        <Button onClick={handleSave} className="w-full">
          <Save className="mr-2 h-4 w-4" />
          Save Automation Settings
        </Button>
      </CardContent>
    </Card>
  );
}
