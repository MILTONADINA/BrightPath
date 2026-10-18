import { useEffect, useState } from "react";
import BusinessIcon from "@mui/icons-material/Business";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { createBankAccountManual } from "@/lib/api/financial";
import { ManualEntryTabContent, type ManualFormData } from "./ManualEntryTabContent";

interface ConnectBankAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const EMPTY_FORM: ManualFormData = {
  name: "",
  bank_name: "",
  account_number: "",
  currency: "",
};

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
  const [manualFormData, setManualFormData] = useState<ManualFormData>(EMPTY_FORM);

  useEffect(() => {
    if (tenantConfigAvailability !== "ready") return;
    setManualFormData((current) =>
      current.currency ? current : { ...current, currency: tenantCurrency.code },
    );
  }, [tenantConfigAvailability, tenantCurrency.code]);

  const manualAccountMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.tenant_id) throw new Error("Tenant information not found");
      return createBankAccountManual({
        account_name: manualFormData.name.trim(),
        bank_name: manualFormData.bank_name.trim(),
        account_number: manualFormData.account_number.trim(),
        currency: manualFormData.currency,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["bank-accounts", profile?.tenant_id] });
      toast.success("Bank account added successfully");
      onOpenChange(false);
      setManualFormData({
        ...EMPTY_FORM,
        currency: tenantConfigAvailability === "ready" ? tenantCurrency.code : "",
      });
    },
    onError: async (error: Error) => {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Failed to add bank account:", error);
      toast.error("Failed to add account: " + error.message);
    },
  });

  const hasValidInput =
    manualFormData.name.trim().length > 0 &&
    manualFormData.bank_name.trim().length > 0 &&
    manualFormData.account_number.trim().length > 0 &&
    /^[A-Z]{3}$/.test(manualFormData.currency);

  const close = () => {
    if (!manualAccountMutation.isPending) onOpenChange(false);
  };

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="md">
      <DialogTitle>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <BusinessIcon />
          Add Bank Account
        </Box>
      </DialogTitle>
      <DialogContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <DialogContentText>
          Add the account details payers should use for school payments.
        </DialogContentText>
        <Alert severity="info">
          <AlertTitle>Manual account setup</AlertTitle>
          Automated bank feeds are not available. BrightPath stores payment-destination details
          here; verify bank-transfer references against the institution&apos;s bank statement.
        </Alert>
        <ManualEntryTabContent formData={manualFormData} setFormData={setManualFormData} />
        {tenantConfigAvailability === "error" && (
          <Alert severity="warning">
            <AlertTitle>Tenant currency unavailable</AlertTitle>
            <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 1 }}>
              Select a three-letter currency explicitly, or retry loading the tenant default.
              <Button
                type="button"
                size="small"
                variant="outlined"
                onClick={() => void refetchTenantConfig()}
              >
                Retry tenant currency
              </Button>
            </Box>
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={close} disabled={manualAccountMutation.isPending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => manualAccountMutation.mutate()}
          disabled={manualAccountMutation.isPending || !hasValidInput}
        >
          {manualAccountMutation.isPending && <CircularProgress size={16} sx={{ mr: 1 }} />}
          {manualAccountMutation.isPending ? "Adding..." : "Add Account"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
