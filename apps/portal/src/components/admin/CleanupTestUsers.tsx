import { useState } from "react";
import axios from "axios";
import Alert from "@mui/material/Alert";
import CircularProgress from "@mui/material/CircularProgress";
import DeleteIcon from "@mui/icons-material/Delete";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/useToast";
import { backendApi } from "@/lib/api/backendApi";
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

export const CLEANUP_DISABLED_MESSAGE = "Test-data cleanup is disabled in this build";

export function CleanupTestUsers() {
  const [isLoading, setIsLoading] = useState(false);
  const [isDisabled, setIsDisabled] = useState(false);
  const { toast } = useToast();

  // SECURITY: This destructive test-data control is development-only.
  if (import.meta.env.PROD) {
    return null;
  }

  const handleCleanup = async () => {
    setIsLoading(true);
    try {
      const { data } = await backendApi.delete<{ success: boolean; message: string }>(
        "/admin/test-data/cleanup",
      );

      toast({
        title: "Cleanup Complete",
        description: data.message,
      });

      // Refresh the page after cleanup
      setTimeout(() => {
        window.location.reload();
      }, 2000);
    } catch (error: unknown) {
      // INV-SEC-103: the backend registers no cleanup route unless explicitly
      // enabled, so a 404 means "disabled in this build", not a failure.
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        setIsDisabled(true);
        return;
      }
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Cleanup error:", error);
      toast({
        title: "Cleanup Failed",
        description: (error instanceof Error ? error.message : String(error)) || "Failed to clean up test data",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (isDisabled) {
    return (
      <Alert severity="info" sx={{ py: 0 }}>
        {CLEANUP_DISABLED_MESSAGE}
      </Alert>
    );
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" size="sm">
          <DeleteIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Cleanup Test Data
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently deletes this tenant's development-only test grades,
            attendance entries, and invoices. It does not delete user accounts.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => { void handleCleanup(); }}
            disabled={isLoading}
            color="error"
          >
            {isLoading && <CircularProgress size={16} sx={{ mr: 1 }} />}
            Yes, Delete Test Data
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
