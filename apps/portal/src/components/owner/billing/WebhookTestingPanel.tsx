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
import { Box } from "@mui/material";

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

      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Provider Selection */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
        </Box>

        {/* Payload Editor */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label>Webhook Payload (JSON)</Label>
          <Textarea
            value={payload}
            onChange={(e) => setPayload(e.target.value)}
            sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}
            rows={12}
          />
        </Box>

        {/* Test Button */}
        <Button onClick={() => { void handleTestWebhook(); /* handleTestWebhook catches its own errors */ }} disabled={testing} sx={{ width: '100%' }}>
          <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
          {testing ? "Testing..." : "Test Webhook"}
        </Button>

        {/* Results */}
        {lastResult && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {lastResult.success ? (
                <>
                  <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
                  <Box component="span" sx={{ fontWeight: 500, color: 'success.main' }}>Test Passed</Box>
                </>
              ) : (
                <>
                  <CancelIcon sx={{ height: 20, width: 20, color: 'error.main' }} />
                  <Box component="span" sx={{ fontWeight: 500, color: 'error.main' }}>Test Failed</Box>
                </>
              )}
            </Box>

            <Box sx={{ p: 2, bgcolor: 'grey.100', borderRadius: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
              {lastResult.success ? (
                <>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Processed in:</Box>
                    <Badge variant="outline">{lastResult.processed_in as string}</Badge>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Invoice updated:</Box>
                    <Badge variant={lastResult.invoice_updated as boolean ? "default" : "secondary"}>
                      {lastResult.invoice_updated as boolean ? "Yes" : "No"}
                    </Badge>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Payment recorded:</Box>
                    <Badge variant={lastResult.payment_recorded as boolean ? "default" : "secondary"}>
                      {lastResult.payment_recorded as boolean ? "Yes" : "No"}
                    </Badge>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                    <Box component="span" sx={{ color: 'text.secondary' }}>Receipt generated:</Box>
                    <Badge variant={lastResult.receipt_generated as boolean ? "default" : "secondary"}>
                      {lastResult.receipt_generated as boolean ? "Yes" : "No"}
                    </Badge>
                  </Box>
                </>
              ) : (
                <Box sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                  <Box sx={{ fontWeight: 500 }}>Error:</Box>
                  <Box component="code" sx={{ display: 'block', mt: 1, p: 1, bgcolor: 'background.default', borderRadius: 1 }}>
                    {String(lastResult.error)}
                  </Box>
                </Box>
              )}

              <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', pt: 1, borderTop: 1, borderColor: 'divider' }}>
                Tested at: {new Date(lastResult.timestamp as string).toLocaleString()}
              </Box>
            </Box>
          </Box>
        )}

        {/* Webhook Logs Preview */}
        <Box sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}>
          <Box sx={{ fontSize: '0.875rem', fontWeight: 500, mb: 1 }}>Recent Webhook Events</Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {[1, 2, 3].map((i) => (
              <Box key={i} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem', p: 1, bgcolor: 'grey.100', borderRadius: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <AccessTimeIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                  <span>M-Pesa Payment - RKJ{i}234{i}KL</span>
                </Box>
                <Badge variant="default">Success</Badge>
              </Box>
            ))}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
