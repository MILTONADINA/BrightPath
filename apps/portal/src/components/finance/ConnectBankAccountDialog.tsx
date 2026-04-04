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
    currency: "KES",
    balance: 0,
  });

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

          <OAuthTabContent oauthProvider={oauthProvider} setOauthProvider={setOauthProvider} />
          <ManualEntryTabContent formData={manualFormData} setFormData={setManualFormData} />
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
