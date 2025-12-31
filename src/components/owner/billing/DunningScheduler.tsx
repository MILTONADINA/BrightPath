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
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Dunning Scheduler</CardTitle>
            <CardDescription>Automated payment reminders for overdue invoices</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor="global-dunning">Enable Dunning</Label>
            <Switch
              id="global-dunning"
              checked={globalEnabled}
              onCheckedChange={setGlobalEnabled}
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {!globalEnabled && (
          <div className="p-4 bg-muted rounded-lg text-sm text-muted-foreground">
            Automated reminders are currently disabled. Enable dunning to start sending payment reminders.
          </div>
        )}

        {globalEnabled && (
          <>
            {/* Dunning Rules */}
            <div className="space-y-4">
              {rules.map((rule) => (
                <div
                  key={rule.id}
                  className={`p-4 border rounded-lg ${!rule.enabled ? "opacity-60" : ""}`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <CalendarTodayIcon className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <div className="font-medium">
                          Day {rule.days_after_due} - {rule.reminder_type} Reminder
                        </div>
                        <div className="text-sm text-muted-foreground">
                          Sent {rule.days_after_due} days after invoice due date
                        </div>
                      </div>
                    </div>
                    <Switch
                      checked={rule.enabled}
                      onCheckedChange={() => handleToggleRule(rule.id)}
                    />
                  </div>

                  <div className="flex items-center gap-2 ml-8">
                    <Badge variant={getReminderColor(rule.reminder_type)}>
                      {rule.reminder_type}
                    </Badge>
                    {rule.channels.map((channel) => (
                      <Badge key={channel} variant="outline" className="capitalize">
                        {channel}
                      </Badge>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Configuration Options */}
            <div className="space-y-4 p-4 bg-muted rounded-lg">
              <div className="font-medium">Additional Settings</div>
              
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Max Reminders per Invoice</Label>
                  <Input type="number" defaultValue="3" min="1" max="10" />
                </div>

                <div className="space-y-2">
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
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Send Summary to Admin</Label>
                  <div className="text-sm text-muted-foreground">
                    Daily email with dunning activity
                  </div>
                </div>
                <Switch defaultChecked />
              </div>
            </div>

            {/* Manual Actions */}
            <div className="flex gap-2">
              <Button onClick={handleSaveRules} className="flex-1">
                <NotificationsIcon className="mr-2 h-4 w-4" />
                Save Schedule
              </Button>
              <Button variant="outline">
                <SendIcon className="mr-2 h-4 w-4" />
                Test Reminder
              </Button>
            </div>

            {/* Stats Preview */}
            <div className="grid grid-cols-3 gap-4 p-4 border rounded-lg">
              <div className="text-center">
                <div className="text-2xl font-bold">15</div>
                <div className="text-sm text-muted-foreground">Pending Reminders</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">42</div>
                <div className="text-sm text-muted-foreground">Sent This Week</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold">85%</div>
                <div className="text-sm text-muted-foreground">Response Rate</div>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
