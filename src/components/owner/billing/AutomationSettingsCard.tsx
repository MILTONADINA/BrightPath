import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import BoltIcon from "@mui/icons-material/Bolt";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import DescriptionIcon from "@mui/icons-material/Description";
import MailIcon from "@mui/icons-material/Mail";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useState } from "react";
import { toast } from "sonner";

export function AutomationSettingsCard() {
  const [settings, setSettings] = useState({
    autoInvoiceGeneration: true,
    autoPaymentProcessing: true,
    autoReceiptSending: true,
    autoReminderSending: true,
    autoSuspension: false,
    autoReactivation: true,
  });

  const handleSave = () => {
    toast.success("Automation settings saved");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Automation Settings</CardTitle>
        <CardDescription>
          Configure automatic billing processes
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="flex items-center gap-2">
              <DescriptionIcon className="h-4 w-4" />
              Auto Invoice Generation
            </Label>
            <p className="text-sm text-muted-foreground">
              Automatically generate invoices on billing dates
            </p>
          </div>
          <Switch
            checked={settings.autoInvoiceGeneration}
            onCheckedChange={(checked) =>
              setSettings({ ...settings, autoInvoiceGeneration: checked })
            }
          />
        </div>

        <Separator />

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="flex items-center gap-2">
              <CreditCardIcon className="h-4 w-4" />
              Auto Payment Processing
            </Label>
            <p className="text-sm text-muted-foreground">
              Process payments automatically when received
            </p>
          </div>
          <Switch
            checked={settings.autoPaymentProcessing}
            onCheckedChange={(checked) =>
              setSettings({ ...settings, autoPaymentProcessing: checked })
            }
          />
        </div>

        <Separator />

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="flex items-center gap-2">
              <MailIcon className="h-4 w-4" />
              Auto Receipt Sending
            </Label>
            <p className="text-sm text-muted-foreground">
              Send payment receipts immediately after payment
            </p>
          </div>
          <Switch
            checked={settings.autoReceiptSending}
            onCheckedChange={(checked) =>
              setSettings({ ...settings, autoReceiptSending: checked })
            }
          />
        </div>

        <Separator />

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="flex items-center gap-2">
              <CalendarTodayIcon className="h-4 w-4" />
              Auto Reminder Sending
            </Label>
            <p className="text-sm text-muted-foreground">
              Send payment reminders based on dunning schedule
            </p>
          </div>
          <Switch
            checked={settings.autoReminderSending}
            onCheckedChange={(checked) =>
              setSettings({ ...settings, autoReminderSending: checked })
            }
          />
        </div>

        <Separator />

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="flex items-center gap-2">
              <BoltIcon className="h-4 w-4" />
              Auto Subscription Suspension
            </Label>
            <p className="text-sm text-muted-foreground">
              Suspend subscriptions after payment grace period
            </p>
          </div>
          <Switch
            checked={settings.autoSuspension}
            onCheckedChange={(checked) =>
              setSettings({ ...settings, autoSuspension: checked })
            }
          />
        </div>

        <Separator />

        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label className="flex items-center gap-2">
              <BoltIcon className="h-4 w-4" />
              Auto Subscription Reactivation
            </Label>
            <p className="text-sm text-muted-foreground">
              Reactivate suspended subscriptions upon payment
            </p>
          </div>
          <Switch
            checked={settings.autoReactivation}
            onCheckedChange={(checked) =>
              setSettings({ ...settings, autoReactivation: checked })
            }
          />
        </div>

        <Button onClick={handleSave} className="w-full">
          Save Automation Settings
        </Button>
      </CardContent>
    </Card>
  );
}
