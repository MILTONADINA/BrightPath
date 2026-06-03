import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ErrorIcon from "@mui/icons-material/Error";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { useAuth } from "@/contexts/AuthContext";
import { fetchLatestUsageSnapshot, generateOverageInvoice } from "@/lib/api/owner";
import { fetchActivePlanInstance as fetchPlanFromSettings } from "@/lib/api/settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";
import { Box } from "@mui/material";

export function UsageOverageManager() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  const { data: usageSnapshot } = useQuery({
    queryKey: ["usage-snapshot", profile?.tenant_id],
    queryFn: async () => {
      return await fetchLatestUsageSnapshot();
    },
    enabled: !!profile?.tenant_id,
  });

  interface PlanInstance {
    template_snapshot?: { parameters?: Record<string, number> } | null;
  }
  const { data: planInstance } = useQuery({
    queryKey: ["plan-instance", profile?.tenant_id],
    queryFn: async () => {
      const data = await fetchPlanFromSettings();
      if (!data) {
        throw new Error('No active plan found for this tenant. Please contact support.');
      }
      return data as unknown as PlanInstance;
    },
    enabled: !!profile?.tenant_id,
  });

  const generateOverageInvoiceMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant ID");
      
      const planData = await fetchPlanFromSettings();
      if (!planData) throw new Error("No active plan found for overage calculation");

      interface TemplateSnapshot { parameters?: Record<string, number> }
      const templateSnapshot = planData.template_snapshot as TemplateSnapshot | undefined;
      const parameters = templateSnapshot?.parameters || {};
      const studentLimit = parameters.max_students || 0;
      const storageLimit = parameters.max_storage_gb || 0;

      const currentUsage = await fetchLatestUsageSnapshot();
      const currentStudentCount = currentUsage.student_count;
      const currentStorageGb = currentUsage.storage_gb;

      const studentOverage = Math.max(0, currentStudentCount - studentLimit);
      const storageOverage = Math.max(0, currentStorageGb - storageLimit);

      if (studentOverage === 0 && storageOverage === 0) {
        throw new Error("No overages detected. Usage within plan limits.");
      }

      return await generateOverageInvoice({
        tenantId: profile.tenant_id,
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
      });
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
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {hasOverage && (
          <Alert variant="destructive">
            <ErrorIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              <strong>Usage Overage Detected</strong>
              <Box component="p" sx={{ mt: 0.5 }}>
                Current usage exceeds plan limits. Additional charges will apply.
              </Box>
            </AlertDescription>
          </Alert>
        )}

        {/* Student Usage */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PeopleIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
              <div>
                <Box component="p" sx={{ fontWeight: 500 }}>Students</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {currentStudents} / {studentLimit} allowed
                </Box>
              </div>
            </Box>
            {studentOverage > 0 && (
              <Badge variant="destructive">+{studentOverage} over limit</Badge>
            )}
          </Box>

          {studentOverage > 0 && (
            <Box sx={{ pl: 3.5, fontSize: '0.875rem' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, borderRadius: 2, bgcolor: 'rgba(211,47,47,0.08)' }}>
                <span>Overage charge</span>
                <Box component="span" sx={{ fontWeight: 600 }}>
                  KES {studentOverageCost.toLocaleString()}
                </Box>
              </Box>
            </Box>
          )}
        </Box>

        {/* Storage Usage */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <TrendingUpIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
              <div>
                <Box component="p" sx={{ fontWeight: 500 }}>Storage</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {currentStorage.toFixed(1)} GB / {storageLimit} GB allowed
                </Box>
              </div>
            </Box>
            {storageOverage > 0 && (
              <Badge variant="destructive">
                +{storageOverage.toFixed(1)} GB over limit
              </Badge>
            )}
          </Box>

          {storageOverage > 0 && (
            <Box sx={{ pl: 3.5, fontSize: '0.875rem' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, borderRadius: 2, bgcolor: 'rgba(211,47,47,0.08)' }}>
                <span>Overage charge</span>
                <Box component="span" sx={{ fontWeight: 600 }}>
                  KES {storageOverageCost.toLocaleString()}
                </Box>
              </Box>
            </Box>
          )}
        </Box>

        {/* Total */}
        {hasOverage && (
          <>
            <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '1.125rem', fontWeight: 600 }}>
                <span>Total Overage Charges</span>
                <Box component="span" sx={{ color: 'error.main' }}>
                  KES {totalOverage.toLocaleString()}
                </Box>
              </Box>
            </Box>

            <Button
              onClick={() => generateOverageInvoiceMutation.mutate()}
              disabled={generateOverageInvoiceMutation.isPending}
              sx={{ width: '100%' }}
            >
              <AttachMoneyIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Generate Overage Invoice
            </Button>
          </>
        )}

        {!hasOverage && (
          <Box sx={{ textAlign: 'center', py: 3, color: 'text.secondary' }}>
            <p>✓ Usage within plan limits</p>
            <Box component="p" sx={{ fontSize: '0.875rem', mt: 0.5 }}>No overage charges at this time</Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
