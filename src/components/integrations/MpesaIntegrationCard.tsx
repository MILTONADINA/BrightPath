import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Smartphone, CheckCircle, XCircle, RefreshCw } from "lucide-react";
import { toast } from "sonner";

export function MpesaIntegrationCard() {
  const [isEnabled, setIsEnabled] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [isTesting, setIsTesting] = useState(false);

  const handleTestConnection = async () => {
    setIsTesting(true);
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 2000));
    setIsTesting(false);
    setIsConnected(true);
    toast.success("M-Pesa connection successful");
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-lg bg-success/10 flex items-center justify-center">
              <Smartphone className="h-6 w-6 text-success" />
            </div>
            <div>
              <CardTitle>M-Pesa Integration</CardTitle>
              <CardDescription>
                Accept mobile money payments from parents
              </CardDescription>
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
                <Label htmlFor="shortcode">Paybill/Till Number</Label>
                <Input
                  id="shortcode"
                  placeholder="Enter your M-Pesa shortcode"
                  defaultValue="174379"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="consumerKey">Consumer Key</Label>
                <Input
                  id="consumerKey"
                  type="password"
                  placeholder="Enter consumer key"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="consumerSecret">Consumer Secret</Label>
                <Input
                  id="consumerSecret"
                  type="password"
                  placeholder="Enter consumer secret"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="passkey">Passkey</Label>
                <Input id="passkey" type="password" placeholder="Enter passkey" />
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={handleTestConnection}
                disabled={isTesting}
              >
                {isTesting ? (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    Testing...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Test Connection
                  </>
                )}
              </Button>
              <Button className="flex-1">Save Configuration</Button>
            </div>

            <div className="rounded-lg bg-muted p-4 text-sm">
              <p className="font-medium mb-2">Features:</p>
              <ul className="space-y-1 text-muted-foreground">
                <li>• Automatic payment verification</li>
                <li>• Real-time transaction updates</li>
                <li>• Receipt generation</li>
                <li>• Payment reminders via SMS</li>
              </ul>
            </div>
          </>
        )}

        {!isEnabled && (
          <div className="text-center py-8 text-muted-foreground">
            <p>Enable M-Pesa integration to configure payment settings</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
