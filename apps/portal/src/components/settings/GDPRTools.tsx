import { useState } from "react";
import Box from "@mui/material/Box";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import SecurityIcon from "@mui/icons-material/Security";
import { useMutation } from "@tanstack/react-query";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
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

export function GDPRTools() {
  const { profile: _profile } = useAuth();
  const [confirmText, setConfirmText] = useState("");

  const exportTenantData = useMutation({
    mutationFn: async () => {
      return invokeEdgeFunction<Record<string, unknown>>("gdpr-export-data");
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
    mutationFn: async (reason: string) => {
      // The gdpr-delete-data edge function requires confirmDelete:true and
      // returns HTTP 400 ("Deletion not confirmed") without it. The typed
      // confirmation gate in this dialog is the user-facing confirmation, so
      // pass the flag explicitly.
      return invokeEdgeFunction<{ success: boolean }>("gdpr-delete-data", { confirmDelete: true, reason });
    },
    onSuccess: () => {
      toast.success("Data deletion request submitted successfully");
      setConfirmText("");
    },
    onError: (error: Error) => {
      toast.error(`Deletion request failed: ${error.message}`);
    },
  });

  const isDeleteConfirmed = confirmText === "DELETE MY DATA";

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

          <Button
            onClick={() => exportTenantData.mutate()}
            disabled={exportTenantData.isPending}
          >
            <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
            {exportTenantData.isPending ? "Exporting..." : "Export All Data"}
          </Button>
        </CardContent>
      </Card>

      {/* Delete Data */}
      <Card sx={{ borderColor: 'error.main', border: 1 }}>
        <CardHeader>
          <CardTitle sx={{ color: 'error.main' }}>
            Delete All Tenant Data
          </CardTitle>
          <CardDescription>
            Permanently delete all data associated with your organization
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Alert variant="destructive">
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              <strong>Warning: This action cannot be undone!</strong>
              <Box component="p" sx={{ mt: 1 }}>
                This will permanently delete all students, grades, financial
                records, and all other data. Your account will be closed and you
                will lose access to the system.
              </Box>
            </AlertDescription>
          </Alert>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="confirm-delete">
              Type <strong>DELETE MY DATA</strong> to confirm
            </Label>
            <Input
              id="confirm-delete"
              placeholder="DELETE MY DATA"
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
                  : "Delete All Data"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete all data for your organization.
                  This action cannot be undone. All users will lose access
                  immediately.
                  <br />
                  <br />
                  <strong>
                    This request will be processed by our team within 30 days as
                    required by GDPR.
                  </strong>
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
                  Submit Deletion Request
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </Box>
  );
}
