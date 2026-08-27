import { useState, useRef, useEffect } from "react";
import BusinessIcon from "@mui/icons-material/Business";
import CircularProgress from "@mui/material/CircularProgress";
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
import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createBankAccountManual } from "@/lib/api/financial";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
import { useAuth } from "@/contexts/AuthContext";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OAuthTabContent, type OAuthProvider } from "./OAuthTabContent";
import { ManualEntryTabContent, type ManualFormData } from "./ManualEntryTabContent";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface ConnectBankAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type ConnectionMethod = "oauth" | "manual";

export function ConnectBankAccountDialog({
  open,
  onOpenChange,
}: ConnectBankAccountDialogProps) {
  const { profile } = useAuth();
  const {
    currency: tenantCurrency,
    availability: tenantConfigAvailability,
    refetch: refetchTenantConfig,
  } = useTenantConfig();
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
  const [manualFormData, setManualFormData] = useState<ManualFormData>({
    name: "",
    bank_name: "",
    account_number: "",
    account_type: "checking",
    currency: "",
    balance: '0.00',
  });

  useEffect(() => {
    if (tenantConfigAvailability !== "ready") return;
    setManualFormData((current) =>
      current.currency
        ? current
        : { ...current, currency: tenantCurrency.code },
    );
  }, [tenantConfigAvailability, tenantCurrency.code]);

  // OAuth connection mutation
  const oauthConnectionMutation = useMutation({
    mutationFn: async (provider: OAuthProvider) => {
      if (!profile?.tenant_id) {
        throw new Error("Tenant information not found");
      }

      const data = await invokeEdgeFunction<{ redirectUrl?: string }>("connect-bank-account-oauth", {
        tenant_id: profile.tenant_id,
        provider: provider,
      });

      if (data?.redirectUrl) {
        const popup = window.open(
          data.redirectUrl,
          "bank-oauth",
          "width=600,height=700,scrollbars=yes,resizable=yes"
        );

        if (popupCheckIntervalRef.current) {
          clearInterval(popupCheckIntervalRef.current);
        }
        popupCheckIntervalRef.current = setInterval(() => {
          if (popup?.closed) {
            if (popupCheckIntervalRef.current) {
              clearInterval(popupCheckIntervalRef.current);
              popupCheckIntervalRef.current = null;
            }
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
        account_name: manualFormData.name,
        bank_name: manualFormData.bank_name,
        account_number: manualFormData.account_number,
        currency: manualFormData.currency,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bank-accounts", profile?.tenant_id] });
      toast.success("Bank account added successfully");
      onOpenChange(false);
      setManualFormData({
        name: "",
        bank_name: "",
        account_number: "",
        account_type: "checking",
        currency:
          tenantConfigAvailability === "ready" ? tenantCurrency.code : "",
        balance: '0.00',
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
    const hasValidCurrency = /^[A-Z]{3}$/.test(manualFormData.currency);
    if (
      !manualFormData.name ||
      !manualFormData.bank_name ||
      !manualFormData.account_number ||
      !hasValidCurrency
    ) {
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
          <TabsList style={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(2, 1fr)' }}>
            <TabsTrigger value="oauth">OAuth Connection</TabsTrigger>
            <TabsTrigger value="manual">Manual Entry</TabsTrigger>
          </TabsList>

          <OAuthTabContent oauthProvider={oauthProvider} setOauthProvider={setOauthProvider} />
          <ManualEntryTabContent formData={manualFormData} setFormData={setManualFormData} />
        </Tabs>

        {connectionMethod === "manual" && tenantConfigAvailability === "error" && (
          <Alert variant="destructive">
            <AlertTitle>Tenant currency unavailable</AlertTitle>
            <AlertDescription sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 1 }}>
              <span>
                Select a three-letter currency explicitly to add this account, or retry loading the tenant default.
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => { void refetchTenantConfig(); }}
              >
                Retry tenant currency
              </Button>
            </AlertDescription>
          </Alert>
        )}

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
                  <CircularProgress size={16} sx={{ mr: 1 }} />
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
              disabled={
                manualAccountMutation.isPending ||
                tenantConfigAvailability === "pending" ||
                !/^[A-Z]{3}$/.test(manualFormData.currency)
              }
            >
              {manualAccountMutation.isPending ? (
                <>
                  <CircularProgress size={16} sx={{ mr: 1 }} />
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
