import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
import { useState } from "react";
import Box from "@mui/material/Box";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import SecurityIcon from "@mui/icons-material/Security";
import { useMutation } from "@tanstack/react-query";
import { exportTenantBackup, requestDataDeletion } from "@/lib/api/data-ops";
import { useAuth } from "@/contexts/AuthContext";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { toast } from "sonner";
import { downloadBlob } from "@/lib/utils/download";

/**
 * Admin-only, TENANT-WIDE data-privacy tools (mounted behind
 * `manage_system_settings` on Settings → Privacy).
 *
 * SCOPE (F1167). Every control here is tenant-wide, so every control targets a
 * tenant-scoped backend route whose tenant_id comes from the JWT:
 *   - Export  -> POST /backup/export                          (all tenant data)
 *   - Request -> POST /settings/data-privacy/deletion-request  (recorded, reviewed)
 *
 * Both cards used to invoke the `gdpr-*-data` edge functions, which are
 * SELF-SERVICE ONLY — export reads the caller's data, while deletion records
 * the caller's request and archives their profile. An admin clicking "Delete
 * All Tenant Data" therefore archived THEIR OWN account (the
 * opposite of the intent, and a self-lockout) while the UI reported "Data
 * deletion request submitted successfully" and the tenant workflow had no
 * request to process. The per-user equivalents live on /settings/privacy
 * (PrivacySettingsPage) and are the only legitimate callers of those functions.
 */
export function GDPRTools() {
  const { profile: _profile } = useAuth();
  const [confirmText, setConfirmText] = useState("");

  const exportTenantData = useMutation({
    mutationFn: async () => {
      return exportTenantBackup();
    },
    onSuccess: (data) => {
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      downloadBlob(
        blob,
        `data-export-${new Date().toISOString().split("T")[0]}.json`
      );
      toast.success("Data exported successfully");
    },
    onError: (error: Error) => {
      toast.error(`Export failed: ${error.message}`);
    },
  });

  const deleteTenantData = useMutation({
    // Tenant-wide erasure is server-authoritative: the backend derives tenant_id
    // from the JWT and atomically records the pending request plus its audit
    // entry. It must NOT go through the gdpr-delete-data edge function, which
    // only records the caller's request and archives them — see the scope note.
    mutationFn: async (reason: string) => requestDataDeletion({ reason }),
    onSuccess: () => {
      // INV-TRUTH-003: only report the pending row and audit log written here;
      // no deployed consumer schedules or performs tenant erasure.
      toast.success(
        "Tenant erasure request recorded and audit-logged. No automatic data erasure is currently scheduled; contact support to arrange completion."
      );
      setConfirmText("");
    },
    onError: (error: Error) => {
      toast.error(`Deletion request failed: ${error.message}`);
    },
  });

  const isDeleteConfirmed = confirmText === "REQUEST TENANT ERASURE";

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Alert>
        <SecurityIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>
          <strong>Data Privacy &amp; GDPR Compliance Tools</strong>
          <Box component="p" sx={{ mt: 1, fontSize: '0.875rem' }}>
            These tools help you comply with data protection regulations like
            GDPR. Use with caution as some actions are irreversible.
          </Box>
        </AlertDescription>
      </Alert>

      {/* Export Data */}
      <Card>
        <CardHeader>
          <CardTitle>Export All Tenant Data</CardTitle>
          <CardDescription>
            Download a complete copy of all data associated with your
            organization
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Alert>
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              This export includes students, grades, financial records, and all
              other data. The file will be in JSON format.
            </AlertDescription>
          </Alert>

          {CLIENT_ROW_EXPORT_ADMITTED && (
            <Button
              onClick={() => exportTenantData.mutate()}
              disabled={exportTenantData.isPending}
            >
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              {exportTenantData.isPending ? "Exporting..." : "Export All Data"}
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Request Data Erasure */}
      <Card sx={{ borderColor: 'error.main', border: 1 }}>
        <CardHeader>
          <CardTitle sx={{ color: 'error.main' }}>
            Request Tenant Data Erasure
          </CardTitle>
          <CardDescription>
            Record a tenant-wide erasure request for administrative review
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Alert variant="destructive">
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              <strong>The request itself does not delete data.</strong>
              <Box component="p" sx={{ mt: 1 }}>
                This records a tenant-wide erasure request for every student,
                grade, financial record and all other data belonging to your
                organization. Nothing is deleted automatically or immediately,
                and your own account is not closed. Contact support to arrange
                completion after administrative review.
              </Box>
            </AlertDescription>
          </Alert>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="confirm-delete">
              Type <strong>REQUEST TENANT ERASURE</strong> to confirm
            </Label>
            <Input
              id="confirm-delete"
              placeholder="REQUEST TENANT ERASURE"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
            />
          </Box>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="destructive"
                disabled={!isDeleteConfirmed || deleteTenantData.isPending}
              >
                <DeleteIcon sx={{ mr: 1, height: 16, width: 16 }} />
                {deleteTenantData.isPending
                  ? "Processing..."
                  : "Request Tenant Erasure"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This records and audit-logs a tenant-wide erasure request. It
                  does not delete data or revoke access. No automatic erasure is
                  scheduled; contact support to arrange reviewed completion.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() =>
                    deleteTenantData.mutate("User requested full data deletion")
                  }
                  sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
                >
                  Record Erasure Request
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </Box>
  );
}
