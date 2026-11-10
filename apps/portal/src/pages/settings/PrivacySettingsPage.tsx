import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import DownloadIcon from "@mui/icons-material/Download";
import DeleteForeverIcon from "@mui/icons-material/DeleteForever";
import PrivacyTipIcon from "@mui/icons-material/PrivacyTip";
import { Link as RouterLink } from "react-router-dom";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useUserConsents } from "@/hooks/useUserConsents";
import { backendApi } from "@/lib/api/backend-api-client";
import { downloadBlob } from "@/lib/utils/download";

const DELETE_CONFIRM_PHRASE = "REQUEST ACCOUNT ERASURE";

export default function PrivacySettingsPage() {
  const { statuses, isLoading, error: consentsError, refetch, setConsent } = useUserConsents();
  const [confirmText, setConfirmText] = useState("");

  const exportMyData = useMutation({
    mutationFn: async () => {
      const response = await backendApi.post<{
        success: boolean;
        data: Record<string, unknown>;
      }>("/gdpr/me/data-export", { format: "json" });
      return response.data.data;
    },
    onSuccess: (data) => {
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      downloadBlob(
        blob,
        `brightpath-my-data-${new Date().toISOString().split("T")[0]}.json`
      );
      toast.success("Your data export has downloaded");
    },
    onError: (error: Error) => {
      toast.error(`Export failed: ${error.message}`);
    },
  });

  const deleteMyAccount = useMutation({
    mutationFn: async () =>
      backendApi.post("/gdpr/me/data-erasure", {
        reason: "User-confirmed self-service erasure",
      }),
    onSuccess: () => {
      toast.success("Data erasure completed");
      setConfirmText("");
    },
    onError: (error: Error) => {
      toast.error(`Deletion request failed: ${error.message}`);
    },
  });

  const isDeleteConfirmed = confirmText === DELETE_CONFIRM_PHRASE;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <PageHeader
        title="Privacy & My Data"
        description="Review your consents and exercise your data rights"
      />

      {/* Consents */}
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <PrivacyTipIcon sx={{ height: 18, width: 18, color: "primary.main" }} />
            Consents
          </CardTitle>
          <CardDescription>
            Manage the legal agreements you have accepted. Withdrawing consent
            may limit your use of BrightPath.
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {isLoading ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
              <CircularProgress size={24} />
            </Box>
          ) : consentsError ? (
            <ErrorState
              error={consentsError}
              title="Consent history unavailable"
              message="Your consent status could not be verified. No consent action is available until the read succeeds."
              retry={() => void refetch()}
            />
          ) : (
            statuses.map((status) => (
              <Box
                key={status.definition.purpose}
                sx={{
                  display: "flex",
                  flexDirection: { xs: "column", sm: "row" },
                  alignItems: { sm: "center" },
                  justifyContent: "space-between",
                  gap: 1.5,
                  p: 2,
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 2,
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                    <Link
                      component={RouterLink}
                      to={status.definition.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      sx={{ fontWeight: 600 }}
                    >
                      {status.definition.label}
                    </Link>
                    {status.accepted ? (
                      <Chip
                        size="small"
                        color={status.outdated ? "warning" : "success"}
                        label={status.outdated ? "Update available" : "Accepted"}
                      />
                    ) : (
                      <Chip size="small" color="default" label="Not accepted" />
                    )}
                  </Box>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    {status.definition.description}
                  </Typography>
                  {status.current && (
                    <Typography variant="caption" color="text.secondary">
                      {status.accepted ? "Accepted" : "Withdrawn"} version{" "}
                      {status.current.version} on{" "}
                      {new Date(status.current.accepted_at).toLocaleDateString()}
                    </Typography>
                  )}
                </Box>
                <Box sx={{ flexShrink: 0 }}>
                  {status.accepted && !status.outdated ? (
                    <Button
                      variant="outlined"
                      color="warning"
                      size="small"
                      disabled={setConsent.isPending}
                      onClick={() =>
                        setConsent.mutate({
                          purpose: status.definition.purpose,
                          accepted: false,
                        })
                      }
                    >
                      Withdraw
                    </Button>
                  ) : (
                    <Button
                      variant="contained"
                      size="small"
                      disabled={setConsent.isPending}
                      onClick={() =>
                        setConsent.mutate({
                          purpose: status.definition.purpose,
                          accepted: true,
                        })
                      }
                    >
                      {status.outdated ? "Accept update" : "Accept"}
                    </Button>
                  )}
                </Box>
              </Box>
            ))
          )}
        </CardContent>
      </Card>

      {/* Download my data */}
      <Card>
        <CardHeader>
          <CardTitle>Download my data</CardTitle>
          <CardDescription>
            Get a copy of the personal data BrightPath holds about you,
            including profile, enrolment, academic, attendance, medical,
            notification, and consent records, as a JSON file.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {CLIENT_ROW_EXPORT_ADMITTED && (
            <Button
              variant="outlined"
              startIcon={
                exportMyData.isPending ? (
                  <CircularProgress size={16} color="inherit" />
                ) : (
                  <DownloadIcon />
                )
              }
              onClick={() => exportMyData.mutate()}
              disabled={exportMyData.isPending}
            >
              {exportMyData.isPending ? "Preparing export..." : "Download my data"}
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Request account erasure */}
      <Card sx={{ border: 1, borderColor: "error.main" }}>
        <CardHeader>
          <CardTitle sx={{ color: "error.main" }}>Erase my account data</CardTitle>
          <CardDescription>
            Permanently erase or anonymise the personal data linked to your account.
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Alert variant="destructive">
            <AlertDescription>
              <strong>This action is immediate and cannot be undone.</strong>{" "}
              Your identity, access, academic links, clinical records, notifications,
              and consents are erased or anonymised in one server transaction.
            </AlertDescription>
          </Alert>

          <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Label htmlFor="confirm-delete-account">
              Type <strong>{DELETE_CONFIRM_PHRASE}</strong> to confirm
            </Label>
            <Input
              id="confirm-delete-account"
              placeholder={DELETE_CONFIRM_PHRASE}
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
            />
          </Box>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="contained"
                color="error"
                startIcon={<DeleteForeverIcon />}
                disabled={!isDeleteConfirmed || deleteMyAccount.isPending}
              >
                {deleteMyAccount.isPending ? "Processing..." : "Erase my account data"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently erases or anonymises the personal data linked
                  to your account and revokes your access immediately.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => deleteMyAccount.mutate()}
                  sx={{
                    bgcolor: "error.main",
                    color: "error.contrastText",
                    "&:hover": { bgcolor: "error.dark" },
                  }}
                >
                  Erase data permanently
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </Box>
  );
}
