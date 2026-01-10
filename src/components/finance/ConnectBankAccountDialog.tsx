import { useState } from "react";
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
import { supabase } from "@/integrations/supabase/client";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
import { useAuth } from "@/contexts/AuthContext";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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
  const [connectionMethod, setConnectionMethod] = useState<ConnectionMethod>("oauth");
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

        // Listen for OAuth callback
        const checkPopup = setInterval(() => {
          if (popup?.closed) {
            clearInterval(checkPopup);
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

      const { data, error } = await supabase
        .from("bank_accounts")
        .insert({
          tenant_id: profile.tenant_id,
          name: manualFormData.name,
          bank_name: manualFormData.bank_name,
          account_number: manualFormData.account_number,
          account_type: manualFormData.account_type,
          currency: manualFormData.currency,
          balance: manualFormData.balance,
          provider: "manual",
          is_active: true,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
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
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BusinessIcon className="h-5 w-5" />
            Connect Bank Account
          </DialogTitle>
          <DialogDescription>
            Connect your bank account using OAuth or add it manually
          </DialogDescription>
        </DialogHeader>

        <Tabs value={connectionMethod} onValueChange={(v) => setConnectionMethod(v as ConnectionMethod)} className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="oauth">OAuth Connection</TabsTrigger>
            <TabsTrigger value="manual">Manual Entry</TabsTrigger>
          </TabsList>

          <TabsContent value="oauth" className="space-y-4">
            <Alert>
              <ErrorIcon className="h-4 w-4" />
              <AlertDescription>
                Connect your bank account securely using OAuth. Your credentials are never stored - we use secure token-based access.
              </AlertDescription>
            </Alert>

            <div className="space-y-2">
              <Label htmlFor="oauth-provider">OAuth Provider</Label>
              <Select value={oauthProvider} onValueChange={(v) => setOauthProvider(v as OAuthProvider)}>
                <SelectTrigger id="oauth-provider">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="plaid">
                    <div className="flex items-center gap-2">
                      <span>Plaid</span>
                      <Badge variant="outline" className="text-xs">Recommended</Badge>
                    </div>
                  </SelectItem>
                  <SelectItem value="yodlee">Yodlee</SelectItem>
                  <SelectItem value="teller">Teller</SelectItem>
                  <SelectItem value="other">Other Provider</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {oauthProvider === "plaid" && "Plaid provides secure bank connections for thousands of financial institutions."}
                {oauthProvider === "yodlee" && "Yodlee offers comprehensive financial data aggregation services."}
                {oauthProvider === "teller" && "Teller provides direct bank API connections for select institutions."}
                {oauthProvider === "other" && "Custom OAuth provider integration."}
              </p>
            </div>

            {oauthProvider === "plaid" && (
              <Alert>
                <CheckCircleIcon className="h-4 w-4" />
                <AlertDescription>
                  <div className="space-y-2">
                    <p className="font-medium">Plaid Features:</p>
                    <ul className="list-disc list-inside text-sm space-y-1">
                      <li>Secure OAuth-based connection</li>
                      <li>Automatic transaction syncing</li>
                      <li>Real-time balance updates</li>
                      <li>Support for 11,000+ financial institutions</li>
                    </ul>
                    <p className="text-xs text-muted-foreground mt-2">
                      Note: Plaid integration requires API credentials to be configured by your administrator.
                    </p>
                  </div>
                </AlertDescription>
              </Alert>
            )}

            <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
              <OpenInNewIcon className="h-4 w-4 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                You'll be redirected to your bank's secure login page to authorize the connection.
              </p>
            </div>
          </TabsContent>

          <TabsContent value="manual" className="space-y-4">
            <Alert>
              <ErrorIcon className="h-4 w-4" />
              <AlertDescription>
                Manually add bank account details. Transactions will need to be imported or synced separately.
              </AlertDescription>
            </Alert>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="account-name">Account Name *</Label>
                <Input
                  id="account-name"
                  value={manualFormData.name}
                  onChange={(e) => setManualFormData({ ...manualFormData, name: e.target.value })}
                  placeholder="e.g., Main Operating Account"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bank-name">Bank Name *</Label>
                <Input
                  id="bank-name"
                  value={manualFormData.bank_name}
                  onChange={(e) => setManualFormData({ ...manualFormData, bank_name: e.target.value })}
                  placeholder="e.g., Kenya Commercial Bank"
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="account-number">Account Number *</Label>
                <Input
                  id="account-number"
                  value={manualFormData.account_number}
                  onChange={(e) => setManualFormData({ ...manualFormData, account_number: e.target.value })}
                  placeholder="Enter account number"
                  required
                />
              </div>

              <div className="space-y-2">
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
              </div>

              <div className="space-y-2">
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
              </div>

              <div className="space-y-2">
                <Label htmlFor="balance">Opening Balance</Label>
                <Input
                  id="balance"
                  type="number"
                  step="0.01"
                  value={manualFormData.balance}
                  onChange={(e) => setManualFormData({ ...manualFormData, balance: parseFloat(e.target.value) || 0 })}
                  placeholder="0.00"
                />
              </div>
            </div>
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
                  <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                  Connecting...
                </>
              ) : (
                <>
                  <OpenInNewIcon className="mr-2 h-4 w-4" />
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
                  <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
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

