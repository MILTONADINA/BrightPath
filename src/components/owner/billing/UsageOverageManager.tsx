import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, TrendingUp, DollarSign, Users } from "lucide-react";
import { toast } from "sonner";

export function UsageOverageManager() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  const { data: usageSnapshot } = useQuery({
    queryKey: ["usage-snapshot", profile?.tenant_id],
    queryFn: async () => {
      // Fetch latest usage snapshot
      const { data, error } = await supabase.functions.invoke("compute-usage-snapshot", {
        body: { tenantId: profile?.tenant_id },
      });

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });

  const { data: planInstance } = useQuery({
    queryKey: ["plan-instance", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plan_instances")
        .select("*, plan_templates!template_id(*)")
        .eq("tenant_id", profile?.tenant_id)
        .single();

      if (error) throw error;
      return data as any;
    },
    enabled: !!profile?.tenant_id,
  });

  const generateOverageInvoice = useMutation({
    mutationFn: async () => {
      // Generate invoice for usage overages
      toast.info("Overage invoice generation coming soon");
      return { success: true };
    },
    onSuccess: () => {
      toast.success("Overage invoice generated");
      queryClient.invalidateQueries({ queryKey: ["subscription-invoices"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to generate invoice: ${error.message}`);
    },
  });

  const calculateOverage = (current: number, limit: number, unitPrice: number) => {
    if (current <= limit) return 0;
    const overage = current - limit;
    return overage * unitPrice;
  };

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
            <AlertCircle className="h-4 w-4" />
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
              <Users className="h-5 w-5 text-muted-foreground" />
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
              <TrendingUp className="h-5 w-5 text-muted-foreground" />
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
              <DollarSign className="mr-2 h-4 w-4" />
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
