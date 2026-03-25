import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import NotificationsIcon from "@mui/icons-material/Notifications";
import SendIcon from "@mui/icons-material/Send";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { toast } from "sonner";
import { Box } from "@mui/material";

type DunningRule = {
  id: string;
  days_after_due: number;
  reminder_type: "friendly" | "urgent" | "final";
  channels: string[];
  enabled: boolean;
};

export function DunningScheduler() {
  const [rules, setRules] = useState<DunningRule[]>([
    {
      id: "1",
      days_after_due: 7,
      reminder_type: "friendly",
      channels: ["email", "sms"],
      enabled: true,
    },
    {
      id: "2",
      days_after_due: 14,
      reminder_type: "urgent",
      channels: ["email", "sms", "whatsapp"],
      enabled: true,
    },
    {
      id: "3",
      days_after_due: 30,
      reminder_type: "final",
      channels: ["email", "sms", "whatsapp"],
      enabled: true,
    },
  ]);

  const [globalEnabled, setGlobalEnabled] = useState(true);

  const handleToggleRule = (ruleId: string) => {
    setRules(rules.map(r => r.id === ruleId ? { ...r, enabled: !r.enabled } : r));
    toast.success("Dunning rule updated");
  };

  const handleSaveRules = () => {
    toast.success("Dunning schedule saved successfully");
  };

  const getReminderColor = (type: string): "default" | "secondary" | "destructive" | "outline" => {
    switch (type) {
      case "friendly":
        return "default";
      case "urgent":
        return "secondary";
      case "final":
        return "destructive";
      default:
        return "outline";
    }
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>Dunning Scheduler</CardTitle>
            <CardDescription>Automated payment reminders for overdue invoices</CardDescription>
          </div>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Label htmlFor="global-dunning">Enable Dunning</Label>
            <Switch
              id="global-dunning"
              checked={globalEnabled}
              onCheckedChange={setGlobalEnabled}
            />
          </Box>
        </Box>
      </CardHeader>

      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {!globalEnabled && (
          <Box sx={{ p: 2, bgcolor: 'grey.100', borderRadius: 2, fontSize: '0.875rem', color: 'text.secondary' }}>
            Automated reminders are currently disabled. Enable dunning to start sending payment reminders.
          </Box>
        )}

        {globalEnabled && (
          <>
            {/* Dunning Rules */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {rules.map((rule) => (
                <Box
                  key={rule.id}
                  sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2, opacity: !rule.enabled ? 0.6 : 1 }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <CalendarTodayIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
                      <div>
                        <Box sx={{ fontWeight: 500 }}>
                          Day {rule.days_after_due} - {rule.reminder_type} Reminder
                        </Box>
                        <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                          Sent {rule.days_after_due} days after invoice due date
                        </Box>
                      </div>
                    </Box>
                    <Switch
                      checked={rule.enabled}
                      onCheckedChange={() => handleToggleRule(rule.id)}
                    />
                  </Box>

                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, ml: 4 }}>
                    <Badge variant={getReminderColor(rule.reminder_type)}>
                      {rule.reminder_type}
                    </Badge>
                    {rule.channels.map((channel) => (
                      <Badge key={channel} variant="outline" sx={{ textTransform: 'capitalize' }}>
                        {channel}
                      </Badge>
                    ))}
                  </Box>
                </Box>
              ))}
            </Box>

            {/* Configuration Options */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, p: 2, bgcolor: 'grey.100', borderRadius: 2 }}>
              <Box sx={{ fontWeight: 500 }}>Additional Settings</Box>
              
              <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Max Reminders per Invoice</Label>
                  <Input type="number" defaultValue="3" min="1" max="10" />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Pause Dunning After</Label>
                  <Select defaultValue="never">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="never">Never (keep trying)</SelectItem>
                      <SelectItem value="30">30 days</SelectItem>
                      <SelectItem value="60">60 days</SelectItem>
                      <SelectItem value="90">90 days</SelectItem>
                    </SelectContent>
                  </Select>
                </Box>
              </Box>

              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  <Label>Send Summary to Admin</Label>
                  <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Daily email with dunning activity
                  </Box>
                </Box>
                <Switch defaultChecked />
              </Box>
            </Box>

            {/* Manual Actions */}
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button onClick={handleSaveRules} sx={{ flex: 1 }}>
                <NotificationsIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Save Schedule
              </Button>
              <Button variant="outline">
                <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Test Reminder
              </Button>
            </Box>

            {/* Stats Preview */}
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
              <Box sx={{ textAlign: 'center' }}>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>15</Box>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Pending Reminders</Box>
              </Box>
              <Box sx={{ textAlign: 'center' }}>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>42</Box>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Sent This Week</Box>
              </Box>
              <Box sx={{ textAlign: 'center' }}>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>85%</Box>
                <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Response Rate</Box>
              </Box>
            </Box>
          </>
        )}
      </CardContent>
    </Card>
  );
}
