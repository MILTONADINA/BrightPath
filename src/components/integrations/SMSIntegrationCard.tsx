import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MessageSquare, CheckCircle, XCircle, Send } from "lucide-react";
import { toast } from "sonner";

export function SMSIntegrationCard() {
  const [isEnabled, setIsEnabled] = useState(false);
  const [isConnected, setIsConnected] = useState(false);

  const handleSendTestSMS = () => {
    toast.success("Test SMS sent successfully");
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center">
              <MessageSquare className="h-6 w-6 text-primary" />
            </div>
            <div>
              <CardTitle>SMS Integration</CardTitle>
              <CardDescription>Send SMS notifications to parents and staff</CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isConnected ? (
              <Badge variant="default" className="gap-1">
                <CheckCircle className="h-3 w-3" />
                Connected
              </Badge>
            ) : (
              <Badge variant="secondary" className="gap-1">
                <XCircle className="h-3 w-3" />
                Not Connected
              </Badge>
            )}
            <Switch checked={isEnabled} onCheckedChange={setIsEnabled} />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {isEnabled && (
          <>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="provider">SMS Provider</Label>
                <Select>
                  <SelectTrigger id="provider">
                    <SelectValue placeholder="Select provider" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="africas_talking">Africa's Talking</SelectItem>
                    <SelectItem value="twilio">Twilio</SelectItem>
                    <SelectItem value="clickatell">Clickatell</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="apiKey">API Key</Label>
                <Input id="apiKey" type="password" placeholder="Enter API key" />
              </div>

              <div className="space-y-2">
                <Label htmlFor="senderId">Sender ID</Label>
                <Input id="senderId" placeholder="e.g., SCHOOL" maxLength={11} />
                <p className="text-xs text-muted-foreground">
                  Maximum 11 characters, alphanumeric
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="testPhone">Test Phone Number</Label>
                <Input
                  id="testPhone"
                  type="tel"
                  placeholder="+254712345678"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={handleSendTestSMS}
              >
                <Send className="h-4 w-4 mr-2" />
                Send Test SMS
              </Button>
              <Button className="flex-1">Save Configuration</Button>
            </div>

            <div className="rounded-lg bg-muted p-4 text-sm">
              <p className="font-medium mb-2">Features:</p>
              <ul className="space-y-1 text-muted-foreground">
                <li>• Bulk SMS sending</li>
                <li>• Scheduled messages</li>
                <li>• Delivery reports</li>
                <li>• Template management</li>
                <li>• Cost tracking</li>
              </ul>
            </div>

            <div className="rounded-lg bg-muted p-4 text-sm">
              <p className="font-medium mb-2">SMS Balance:</p>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Available credits</span>
                <span className="font-bold">1,250 SMS</span>
              </div>
            </div>
          </>
        )}

        {!isEnabled && (
          <div className="text-center py-8 text-muted-foreground">
            <p>Enable SMS integration to configure messaging settings</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
