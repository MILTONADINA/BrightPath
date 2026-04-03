import { useState, useRef, useEffect } from "react";
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createBankAccountManual } from "@/lib/api/financial";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
import { useAuth } from "@/contexts/AuthContext";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Box } from "@mui/material";

interface ConnectBankAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type ConnectionMethod = "oauth" | "manual";

type OAuthProvider = "plaid" | "yodlee" | "teller" | "other";

export function ConnectBankAccountDialog({
  open,
  onOpenChange,
}: ConnectBankAccountDialogProps) {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const popupCheckIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [connectionMethod, setConnectionMethod] = useState<ConnectionMethod>("oauth");

  // Clean up the popup check interval on unmount
  useEffect(() => {
    return () => {
      if (popupCheckIntervalRef.current) {
        clearInterval(popupCheckIntervalRef.current);
        popupCheckIntervalRef.current = null;
      }
    };
  }, []);
  const [oauthProvider, setOauthProvider] = useState<OAuthProvider>("plaid");
  const [isConnecting, setIsConnecting] = useState(false);

  // Manual entry form state
  const [manualFormData, setManualFormData] = useState({
    name: "",
    bank_name: "",
    account_number: "",
    account_type: "checking" as "checking" | "savings" | "current" | "other",
    currency: "KES",
    balance: 0,
  });

  // OAuth connection mutation
  const oauthConnectionMutation = useMutation({
    mutationFn: async (provider: OAuthProvider) => {
      if (!profile?.tenant_id) {
        throw new Error("Tenant information not found");
      }

      // Invoke edge function to initiate OAuth flow
      const data = await invokeEdgeFunction<{ redirectUrl?: string }>("connect-bank-account-oauth", {
        tenant_id: profile.tenant_id,
        provider: provider,
      });

      // If we get a redirect URL, open it in a new window
      if (data?.redirectUrl) {
        // Open OAuth popup
        const popup = window.open(
          data.redirectUrl,
          "bank-oauth",
          "width=600,height=700,scrollbars=yes,resizable=yes"
        );

        // Listen for OAuth callback (store in ref for cleanup)
        if (popupCheckIntervalRef.current) {
          clearInterval(popupCheckIntervalRef.current);
        }
        popupCheckIntervalRef.current = setInterval(() => {
          if (popup?.closed) {
            if (popupCheckIntervalRef.current) {
              clearInterval(popupCheckIntervalRef.current);
              popupCheckIntervalRef.current = null;
            }
            // Check if account was added
            queryClient.invalidateQueries({ queryKey: ["bank-accounts", profile.tenant_id] });
          }
        }, 1000);

        return data;
      }

      return data;
    },
    onSuccess: (data) => {
      if (data?.redirectUrl) {
        toast.success("Redirecting to bank connection...");
      } else {
        toast.success("Bank account connection initiated");
      }
    },
    onError: async (error: Error) => {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("OAuth connection error:", error);
      toast.error(`Failed to connect: ${error.message}`);
    },
  });

  // Manual account creation mutation
  const manualAccountMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.tenant_id) {
        throw new Error("Tenant information not found");
      }

      return createBankAccountManual({
        name: manualFormData.name,
        bank_name: manualFormData.bank_name,
        account_number: manualFormData.account_number,
        account_type: manualFormData.account_type,
        currency: manualFormData.currency,
        balance: manualFormData.balance,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bank-accounts", profile?.tenant_id] });
      toast.success("Bank account added successfully");
      onOpenChange(false);
      // Reset form
      setManualFormData({
        name: "",
        bank_name: "",
        account_number: "",
        account_type: "checking",
        currency: "KES",
        balance: 0,
      });
    },
    onError: async (error: Error) => {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to add bank account:", error);
      toast.error(`Failed to add account: ${error.message}`);
    },
  });

  const handleOAuthConnect = async () => {
    setIsConnecting(true);
    try {
      await oauthConnectionMutation.mutateAsync(oauthProvider);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleManualSubmit = () => {
    if (!manualFormData.name || !manualFormData.bank_name || !manualFormData.account_number) {
      toast.error("Please fill in all required fields");
      return;
    }
    manualAccountMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <BusinessIcon sx={{ height: 20, width: 20 }} />
            Connect Bank Account
          </DialogTitle>
          <DialogDescription>
            Connect your bank account using OAuth or add it manually
          </DialogDescription>
        </DialogHeader>

        <Tabs value={connectionMethod} onValueChange={(v) => setConnectionMethod(v as ConnectionMethod)} sx={{ width: '100%' }}>
          <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <TabsTrigger value="oauth">OAuth Connection</TabsTrigger>
            <TabsTrigger value="manual">Manual Entry</TabsTrigger>
          </TabsList>

          <TabsContent value="oauth" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Alert>
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                Connect your bank account securely using OAuth. Your credentials are never stored - we use secure token-based access.
              </AlertDescription>
            </Alert>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="oauth-provider">OAuth Provider</Label>
              <Select value={oauthProvider} onValueChange={(v) => setOauthProvider(v as OAuthProvider)}>
                <SelectTrigger id="oauth-provider">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="plaid">
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <span>Plaid</span>
                      <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>Recommended</Badge>
                    </Box>
                  </SelectItem>
                  <SelectItem value="yodlee">Yodlee</SelectItem>
                  <SelectItem value="teller">Teller</SelectItem>
                  <SelectItem value="other">Other Provider</SelectItem>
                </SelectContent>
              </Select>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                {oauthProvider === "plaid" && "Plaid provides secure bank connections for thousands of financial institutions."}
                {oauthProvider === "yodlee" && "Yodlee offers comprehensive financial data aggregation services."}
                {oauthProvider === "teller" && "Teller provides direct bank API connections for select institutions."}
                {oauthProvider === "other" && "Custom OAuth provider integration."}
              </Box>
            </Box>

            {oauthProvider === "plaid" && (
              <Alert>
                <CheckCircleIcon sx={{ height: 16, width: 16 }} />
                <AlertDescription>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>Plaid Features:</Box>
                    <Box component="ul" sx={{ listStyleType: 'disc', listStylePosition: 'inside', fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                      <li>Secure OAuth-based connection</li>
                      <li>Automatic transaction syncing</li>
                      <li>Real-time balance updates</li>
                      <li>Support for 11,000+ financial institutions</li>
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 1 }}>
                      Note: Plaid integration requires API credentials to be configured by your administrator.
                    </Box>
                  </Box>
                </AlertDescription>
              </Alert>
            )}

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.5, bgcolor: 'grey.100', borderRadius: 2 }}>
              <OpenInNewIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                You'll be redirected to your bank's secure login page to authorize the connection.
              </Box>
            </Box>
          </TabsContent>

          <TabsContent value="manual" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Alert>
              <ErrorIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                Manually add bank account details. Transactions will need to be imported or synced separately.
              </AlertDescription>
            </Alert>

            <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(2, 1fr)' }, gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="account-name">Account Name *</Label>
                <Input
                  id="account-name"
                  value={manualFormData.name}
                  onChange={(e) => setManualFormData({ ...manualFormData, name: e.target.value })}
                  placeholder="e.g., Main Operating Account"
                  required
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="bank-name">Bank Name *</Label>
                <Input
                  id="bank-name"
                  value={manualFormData.bank_name}
                  onChange={(e) => setManualFormData({ ...manualFormData, bank_name: e.target.value })}
                  placeholder="e.g., Kenya Commercial Bank"
                  required
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="account-number">Account Number *</Label>
                <Input
                  id="account-number"
                  value={manualFormData.account_number}
                  onChange={(e) => setManualFormData({ ...manualFormData, account_number: e.target.value })}
                  placeholder="Enter account number"
                  required
                />
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="account-type">Account Type *</Label>
                <Select
                  value={manualFormData.account_type}
                  onValueChange={(v) => setManualFormData({ ...manualFormData, account_type: v as typeof manualFormData.account_type })}
                >
                  <SelectTrigger id="account-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="checking">Checking</SelectItem>
                    <SelectItem value="savings">Savings</SelectItem>
                    <SelectItem value="current">Current</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="currency">Currency *</Label>
                <Select
                  value={manualFormData.currency}
                  onValueChange={(v) => setManualFormData({ ...manualFormData, currency: v })}
                >
                  <SelectTrigger id="currency">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="KES">KES (Kenyan Shilling)</SelectItem>
                    <SelectItem value="USD">USD (US Dollar)</SelectItem>
                    <SelectItem value="GBP">GBP (British Pound)</SelectItem>
                    <SelectItem value="EUR">EUR (Euro)</SelectItem>
                  </SelectContent>
                </Select>
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="balance">Opening Balance</Label>
                <Input
                  id="balance"
                  type="number"
                  step="0.01"
                  value={manualFormData.balance}
                  onChange={(e) => setManualFormData({ ...manualFormData, balance: parseFloat(e.target.value) || 0 })}
                  placeholder="0.00"
                />
              </Box>
            </Box>
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {connectionMethod === "oauth" ? (
            <Button
              onClick={handleOAuthConnect}
              disabled={isConnecting || oauthConnectionMutation.isPending}
            >
              {isConnecting || oauthConnectionMutation.isPending ? (
                <>
                  <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                  Connecting...
                </>
              ) : (
                <>
                  <OpenInNewIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  Connect via {oauthProvider === "plaid" ? "Plaid" : oauthProvider === "yodlee" ? "Yodlee" : oauthProvider === "teller" ? "Teller" : "OAuth"}
                </>
              )}
            </Button>
          ) : (
            <Button
              onClick={handleManualSubmit}
              disabled={manualAccountMutation.isPending}
            >
              {manualAccountMutation.isPending ? (
                <>
                  <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                  Adding...
                </>
              ) : (
                "Add Account"
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

