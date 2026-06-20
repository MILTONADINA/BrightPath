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
import { Alert, Box } from "@mui/material";

export function AutomationSettingsCard() {
  // These billing-automation toggles have no server-side persistence or job
  // wiring yet, so the card is presented read-only: switches reflect the
  // platform defaults but cannot be changed, and there is no Save action that
  // would falsely confirm a policy change. Once a tenant-scoped
  // billing-automation-settings store + endpoints land, seed `settings` from a
  // query, drop `disabled`, and wire Save to the PATCH mutation.
  const [settings] = useState({
    autoInvoiceGeneration: true,
    autoPaymentProcessing: true,
    autoReceiptSending: true,
    autoReminderSending: true,
    autoSuspension: false,
    autoReactivation: true,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Automation Settings</CardTitle>
        <CardDescription>
          Configure automatic billing processes
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Alert severity="info" data-testid="automation-not-configurable">
          These automation policies reflect the current platform defaults and
          are not yet configurable. Per-tenant overrides are coming soon.
        </Alert>

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            <Label sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <DescriptionIcon sx={{ height: 16, width: 16 }} />
              Auto Invoice Generation
            </Label>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Automatically generate invoices on billing dates
            </Box>
          </Box>
          <Switch checked={settings.autoInvoiceGeneration} disabled />
        </Box>

        <Separator />

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            <Label sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CreditCardIcon sx={{ height: 16, width: 16 }} />
              Auto Payment Processing
            </Label>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Process payments automatically when received
            </Box>
          </Box>
          <Switch checked={settings.autoPaymentProcessing} disabled />
        </Box>

        <Separator />

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            <Label sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <MailIcon sx={{ height: 16, width: 16 }} />
              Auto Receipt Sending
            </Label>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Send payment receipts immediately after payment
            </Box>
          </Box>
          <Switch checked={settings.autoReceiptSending} disabled />
        </Box>

        <Separator />

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            <Label sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CalendarTodayIcon sx={{ height: 16, width: 16 }} />
              Auto Reminder Sending
            </Label>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Send payment reminders based on dunning schedule
            </Box>
          </Box>
          <Switch checked={settings.autoReminderSending} disabled />
        </Box>

        <Separator />

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            <Label sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <BoltIcon sx={{ height: 16, width: 16 }} />
              Auto Subscription Suspension
            </Label>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Suspend subscriptions after payment grace period
            </Box>
          </Box>
          <Switch checked={settings.autoSuspension} disabled />
        </Box>

        <Separator />

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
            <Label sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <BoltIcon sx={{ height: 16, width: 16 }} />
              Auto Subscription Reactivation
            </Label>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Reactivate suspended subscriptions upon payment
            </Box>
          </Box>
          <Switch checked={settings.autoReactivation} disabled />
        </Box>

        <Button disabled sx={{ width: '100%' }}>
          Save Automation Settings
        </Button>
      </CardContent>
    </Card>
  );
}
