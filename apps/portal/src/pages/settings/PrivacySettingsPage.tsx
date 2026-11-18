/**
 * Privacy & My Data. Feature 08 (FR-004, Screen Requirements: privacy
 * settings) adds the release-profile telemetry stance: operational telemetry,
 * product analytics, crash diagnostics and session replay as four separately
 * approved inventories, with no analytics/crash/replay toggle (see
 * TelemetryStanceSection). Consents live in PrivacyConsentsSection.
 */
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import DownloadIcon from "@mui/icons-material/Download";
import DeleteForeverIcon from "@mui/icons-material/DeleteForever";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/PageHeader";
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
import { PrivacyConsentsSection } from "@/components/cohort-profiles/PrivacyConsentsSection";
import { TelemetryStanceSection } from "@/components/cohort-profiles/TelemetryStanceSection";
import { backendApi } from "@/lib/api/backend-api-client";
import { downloadBlob } from "@/lib/utils/download";

const DELETE_CONFIRM_PHRASE = "REQUEST ACCOUNT ERASURE";

export default function PrivacySettingsPage() {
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
      toast.success("Request sent. Your school will review it.");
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

      <PrivacyConsentsSection />

      <TelemetryStanceSection />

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
        </CardContent>
      </Card>

      {/* Request account erasure */}
      <Card sx={{ border: 1, borderColor: "error.main" }}>
        <CardHeader>
          <CardTitle sx={{ color: "error.main" }}>Ask to erase my account data</CardTitle>
          <CardDescription>
            Ask your school to erase or anonymise the personal data linked to your account.
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <Alert variant="destructive">
            <AlertDescription>
              <strong>Your school reviews this request first.</strong>{" "}
              Nothing is deleted until they approve it. Attendance, grades and
              payment records are kept, because the school must keep them.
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
                {deleteMyAccount.isPending ? "Sending..." : "Request erasure"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Send this request?</AlertDialogTitle>
                <AlertDialogDescription>
                  Your school will review it. If they approve, your personal
                  details are removed and you lose access to your account.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => deleteMyAccount.mutate()}
                  color="error"
                >
                  Send request
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </Box>
  );
}
