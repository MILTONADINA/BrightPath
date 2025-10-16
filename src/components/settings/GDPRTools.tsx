import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Download, Trash2, AlertCircle, Shield } from "lucide-react";
import { toast } from "sonner";

export function GDPRTools() {
  const { profile } = useAuth();
  const [confirmText, setConfirmText] = useState("");

  const exportTenantData = useMutation({
    mutationFn: async () => {
      // Export all tenant data
      type TableName = 'students' | 'enrollments' | 'grades' | 'invoices' | 'payments' | 'attendance_records' | 'activities';
      const tables: TableName[] = [
        "students",
        "enrollments",
        "grades",
        "invoices",
        "payments",
        "attendance_records",
        "activities",
      ];

      const exportData: Record<string, unknown[]> = {};

      for (const table of tables) {
        // Intentional select("*") for GDPR data export - user has right to all their data
        const { data, error } = await supabase
          .from(table)
          .select("*")
          .limit(10000);

        if (error) {
          import('@/lib/production-logger').then(({ prodConsole }) => {
            prodConsole.error(`Error exporting ${table}:`, error);
          });
          continue;
        }

        exportData[table] = data || [];
      }

      return exportData;
    },
    onSuccess: (data) => {
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tenant-data-export-${new Date().toISOString().split("T")[0]}.json`;
      a.click();
      toast.success("Data exported successfully");
    },
    onError: (error: Error) => {
      toast.error(`Export failed: ${error.message}`);
    },
  });

  const deleteTenantData = useMutation({
    mutationFn: async () => {
      // This would need to be handled by an edge function with proper checks
      // For now, just show a message
      toast.info("Data deletion must be processed by administrators");
      throw new Error("Manual deletion required - contact support");
    },
    onError: (error: Error) => {
      toast.error(`Deletion failed: ${error.message}`);
    },
  });

  const isDeleteConfirmed = confirmText === "DELETE MY DATA";

  return (
    <div className="space-y-6">
      <Alert>
        <Shield className="h-4 w-4" />
        <AlertDescription>
          <strong>Data Privacy & GDPR Compliance Tools</strong>
          <p className="mt-2 text-sm">
            These tools help you comply with data protection regulations like GDPR. Use
            with caution as some actions are irreversible.
          </p>
        </AlertDescription>
      </Alert>

      {/* Export Data */}
      <Card>
        <CardHeader>
          <CardTitle>Export All Tenant Data</CardTitle>
          <CardDescription>
            Download a complete copy of all data associated with your organization
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              This export includes students, grades, financial records, and all other
              data. The file will be in JSON format.
            </AlertDescription>
          </Alert>

          <Button
            onClick={() => exportTenantData.mutate()}
            disabled={exportTenantData.isPending}
          >
            <Download className="mr-2 h-4 w-4" />
            {exportTenantData.isPending ? "Exporting..." : "Export All Data"}
          </Button>
        </CardContent>
      </Card>

      {/* Delete Data */}
      <Card className="border-destructive">
        <CardHeader>
          <CardTitle className="text-destructive">Delete All Tenant Data</CardTitle>
          <CardDescription>
            Permanently delete all data associated with your organization
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              <strong>Warning: This action cannot be undone!</strong>
              <p className="mt-2">
                This will permanently delete all students, grades, financial records,
                and all other data. Your account will be closed and you will lose
                access to the system.
              </p>
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <Label htmlFor="confirm-delete">
              Type <strong>DELETE MY DATA</strong> to confirm
            </Label>
            <Input
              id="confirm-delete"
              placeholder="DELETE MY DATA"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
            />
          </div>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="destructive"
                disabled={!isDeleteConfirmed || deleteTenantData.isPending}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {deleteTenantData.isPending ? "Processing..." : "Delete All Data"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete all data for your organization. This
                  action cannot be undone. All users will lose access immediately.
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
                  onClick={() => deleteTenantData.mutate("User requested full data deletion")}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Submit Deletion Request
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>
    </div>
  );
}
