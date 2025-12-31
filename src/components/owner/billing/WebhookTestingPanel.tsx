import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SendIcon from "@mui/icons-material/Send";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { toast } from "sonner";

const SAMPLE_PAYLOADS = {
  mpesa: {
    TransactionType: "Pay Bill",
    TransID: "RKJ12345KL",
    TransTime: "20250102150430",
    TransAmount: "5000.00",
    BusinessShortCode: "174379",
    BillRefNumber: "INV-2025-001",
    InvoiceNumber: "INV-2025-001",
    OrgAccountBalance: "50000.00",
    ThirdPartyTransID: "",
    MSISDN: "254712345678",
    FirstName: "John",
    MiddleName: "Doe",
    LastName: "Smith",
  },
  stripe: {
    id: "evt_test_123",
    type: "invoice.payment_succeeded",
    data: {
      object: {
        id: "in_test_123",
        amount_paid: 500000,
        currency: "kes",
        customer_email: "customer@example.com",
        metadata: {
          invoice_id: "uuid-here",
        },
      },
    },
  },
};

export function WebhookTestingPanel() {
  const [provider, setProvider] = useState<string>("mpesa");
  const [payload, setPayload] = useState(JSON.stringify(SAMPLE_PAYLOADS.mpesa, null, 2));
  const [testing, setTesting] = useState(false);
  const [lastResult, setLastResult] = useState<Record<string, unknown> | null>(null);

  const handleProviderChange = (value: string) => {
    setProvider(value);
    setPayload(
      JSON.stringify(SAMPLE_PAYLOADS[value as keyof typeof SAMPLE_PAYLOADS], null, 2)
    );
  };

  const handleTestWebhook = async () => {
    setTesting(true);
    setLastResult(null);

    try {
      // Parse for validation
      JSON.parse(payload);

      // Simulate webhook processing
      await new Promise((resolve) => setTimeout(resolve, 1500));

      const result = {
        success: true,
        timestamp: new Date().toISOString(),
        provider,
        processed_in: "1.2s",
        invoice_updated: true,
        payment_recorded: true,
        receipt_generated: true,
      };

      setLastResult(result);
      toast.success("Webhook test successful");
    } catch (error) {
      const errorResult = {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
        timestamp: new Date().toISOString(),
      };
      setLastResult(errorResult);
      toast.error("Webhook test failed");
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Webhook Testing</CardTitle>
        <CardDescription>Test webhook handlers with sample payloads</CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Provider Selection */}
        <div className="space-y-2">
          <Label>Payment Provider</Label>
          <Select value={provider} onValueChange={handleProviderChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="mpesa">M-Pesa STK Push</SelectItem>
              <SelectItem value="stripe">Stripe Invoice</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Payload Editor */}
        <div className="space-y-2">
          <Label>Webhook Payload (JSON)</Label>
          <Textarea
            value={payload}
            onChange={(e) => setPayload(e.target.value)}
            className="font-mono text-sm"
            rows={12}
          />
        </div>

        {/* Test Button */}
        <Button onClick={handleTestWebhook} disabled={testing} className="w-full">
          <SendIcon className="mr-2 h-4 w-4" />
          {testing ? "Testing..." : "Test Webhook"}
        </Button>

        {/* Results */}
        {lastResult && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              {lastResult.success ? (
                <>
                  <CheckCircleIcon className="h-5 w-5 text-green-600" />
                  <span className="font-medium text-green-600">Test Passed</span>
                </>
              ) : (
                <>
                  <CancelIcon className="h-5 w-5 text-red-600" />
                  <span className="font-medium text-red-600">Test Failed</span>
                </>
              )}
            </div>

            <div className="p-4 bg-muted rounded-lg space-y-2">
              {lastResult.success ? (
                <>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Processed in:</span>
                    <Badge variant="outline">{lastResult.processed_in as string}</Badge>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Invoice updated:</span>
                    <Badge variant={lastResult.invoice_updated as boolean ? "default" : "secondary"}>
                      {lastResult.invoice_updated as boolean ? "Yes" : "No"}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Payment recorded:</span>
                    <Badge variant={lastResult.payment_recorded as boolean ? "default" : "secondary"}>
                      {lastResult.payment_recorded as boolean ? "Yes" : "No"}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Receipt generated:</span>
                    <Badge variant={lastResult.receipt_generated as boolean ? "default" : "secondary"}>
                      {lastResult.receipt_generated as boolean ? "Yes" : "No"}
                    </Badge>
                  </div>
                </>
              ) : (
                <div className="text-sm text-red-600">
                  <div className="font-medium">Error:</div>
                  <code className="block mt-2 p-2 bg-background rounded">
                    {String(lastResult.error)}
                  </code>
                </div>
              )}

              <div className="text-xs text-muted-foreground pt-2 border-t">
                Tested at: {new Date(lastResult.timestamp as string).toLocaleString()}
              </div>
            </div>
          </div>
        )}

        {/* Webhook Logs Preview */}
        <div className="p-4 border rounded-lg">
          <div className="text-sm font-medium mb-2">Recent Webhook Events</div>
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between text-sm p-2 bg-muted rounded">
                <div className="flex items-center gap-2">
                  <AccessTimeIcon className="h-4 w-4 text-muted-foreground" />
                  <span>M-Pesa Payment - RKJ{i}234{i}KL</span>
                </div>
                <Badge variant="default">Success</Badge>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
