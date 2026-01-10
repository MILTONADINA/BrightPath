import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ErrorIcon from "@mui/icons-material/Error";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { supabase } from "@/integrations/supabase/client";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";

export function UsageOverageManager() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  const { data: usageSnapshot } = useQuery({
    queryKey: ["usage-snapshot", profile?.tenant_id],
    queryFn: async () => {
      // Fetch latest usage from table directly instead of edge function for consistency
      const { data } = await supabase
        .from("usage_snapshots_daily")
        .select("active_students, storage_used_mb")
        .eq("tenant_id", profile?.tenant_id)
        .order("snapshot_date", { ascending: false })
        .limit(1)
        .maybeSingle();
      
      return {
        student_count: data?.active_students || 0,
        storage_gb: (data?.storage_used_mb || 0) / 1024
      };
    },
    enabled: !!profile?.tenant_id,
  });

  interface PlanInstance {
    template_snapshot?: { parameters?: Record<string, number> } | null;
  }
  const { data: planInstance } = useQuery({
    queryKey: ["plan-instance", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plan_instances")
        .select("*, plan_templates!template_id(*)")
      .eq("tenant_id", profile?.tenant_id || "")
      .maybeSingle();

      if (error) throw error;
      if (!data) {
        throw new Error('No active plan found for this tenant. Please contact support.');
      }
      return data as PlanInstance;
    },
    enabled: !!profile?.tenant_id,
  });

  const generateOverageInvoice = useMutation({
    mutationFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant ID");
      
      // Get plan limits
      const { data: planInstance, error: planError } = await supabase
        .from("plan_instances")
        .select("template_snapshot, tenant_id")
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (planError) throw planError;
      if (!planInstance) throw new Error("No active plan found for overage calculation");

      // Parse template snapshot
      interface TemplateSnapshot { parameters?: Record<string, number> }
      const templateSnapshot = planInstance.template_snapshot as TemplateSnapshot | undefined;
      const parameters = templateSnapshot?.parameters || {};
      const studentLimit = parameters.max_students || 0;
      const storageLimit = parameters.max_storage_gb || 0;

      // Get current usage from database
      const { data: currentUsage } = await supabase
        .from("usage_snapshots_daily")
        .select("active_students, storage_used_mb")
        .eq("tenant_id", profile.tenant_id)
        .order("snapshot_date", { ascending: false })
        .limit(1)
        .maybeSingle();

      const currentStudentCount = currentUsage?.active_students || 0;
      const currentStorageGb = (currentUsage?.storage_used_mb || 0) / 1024;

      const studentOverage = Math.max(0, currentStudentCount - studentLimit);
      const storageOverage = Math.max(0, currentStorageGb - storageLimit);

      if (studentOverage === 0 && storageOverage === 0) {
        throw new Error("No overages detected. Usage within plan limits.");
      }

      // Generate invoice via edge function
      const data = await invokeEdgeFunction(
        "generate-subscription-invoice",
        {
          tenantId: profile.tenant_id,
          dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          items: [
            ...(studentOverage > 0 ? [{
              description: `Student Overage (${studentOverage} students over ${studentLimit} limit)`,
              quantity: studentOverage,
              unit_price: 5.00,
              amount: studentOverage * 5.00
            }] : []),
            ...(storageOverage > 0 ? [{
              description: `Storage Overage (${storageOverage.toFixed(2)} GB over ${storageLimit} GB limit)`,
              quantity: storageOverage,
              unit_price: 2.00,
              amount: storageOverage * 2.00
            }] : [])
          ]
        }
      );

      return data;
    },
    onSuccess: () => {
      toast.success("Overage invoice generated successfully");
      queryClient.invalidateQueries({ queryKey: ["subscription-invoices"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to generate invoice: ${error.message}`);
    },
  });


  const studentLimit = planInstance?.template_snapshot?.parameters?.student_limit || 100;
  const currentStudents = usageSnapshot?.student_count || 0;
  const studentOverage = Math.max(0, currentStudents - studentLimit);
  const studentOverageCost = studentOverage * 50; // KES 50 per student

  const storageLimit = planInstance?.template_snapshot?.parameters?.storage_gb || 10;
  const currentStorage = usageSnapshot?.storage_gb || 0;
  const storageOverage = Math.max(0, currentStorage - storageLimit);
  const storageOverageCost = storageOverage * 100; // KES 100 per GB

  const totalOverage = studentOverageCost + storageOverageCost;
  const hasOverage = totalOverage > 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Usage Overage Management</CardTitle>
        <CardDescription>
          Monitor and bill for usage exceeding plan limits
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {hasOverage && (
          <Alert variant="destructive">
            <ErrorIcon className="h-4 w-4" />
            <AlertDescription>
              <strong>Usage Overage Detected</strong>
              <p className="mt-1">
                Current usage exceeds plan limits. Additional charges will apply.
              </p>
            </AlertDescription>
          </Alert>
        )}

        {/* Student Usage */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PeopleIcon className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="font-medium">Students</p>
                <p className="text-sm text-muted-foreground">
                  {currentStudents} / {studentLimit} allowed
                </p>
              </div>
            </div>
            {studentOverage > 0 && (
              <Badge variant="destructive">+{studentOverage} over limit</Badge>
            )}
          </div>

          {studentOverage > 0 && (
            <div className="pl-7 text-sm">
              <div className="flex items-center justify-between p-3 bg-destructive/10 rounded-lg">
                <span>Overage charge</span>
                <span className="font-semibold">
                  KES {studentOverageCost.toLocaleString()}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Storage Usage */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUpIcon className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="font-medium">Storage</p>
                <p className="text-sm text-muted-foreground">
                  {currentStorage.toFixed(1)} GB / {storageLimit} GB allowed
                </p>
              </div>
            </div>
            {storageOverage > 0 && (
              <Badge variant="destructive">
                +{storageOverage.toFixed(1)} GB over limit
              </Badge>
            )}
          </div>

          {storageOverage > 0 && (
            <div className="pl-7 text-sm">
              <div className="flex items-center justify-between p-3 bg-destructive/10 rounded-lg">
                <span>Overage charge</span>
                <span className="font-semibold">
                  KES {storageOverageCost.toLocaleString()}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Total */}
        {hasOverage && (
          <>
            <div className="border-t pt-4">
              <div className="flex items-center justify-between text-lg font-semibold">
                <span>Total Overage Charges</span>
                <span className="text-destructive">
                  KES {totalOverage.toLocaleString()}
                </span>
              </div>
            </div>

            <Button
              onClick={() => generateOverageInvoice.mutate()}
              disabled={generateOverageInvoice.isPending}
              className="w-full"
            >
              <AttachMoneyIcon className="mr-2 h-4 w-4" />
              Generate Overage Invoice
            </Button>
          </>
        )}

        {!hasOverage && (
          <div className="text-center py-6 text-muted-foreground">
            <p>✓ Usage within plan limits</p>
            <p className="text-sm mt-1">No overage charges at this time</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
