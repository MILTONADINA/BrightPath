import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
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
import {
  calculateOverageSummary,
  STORAGE_OVERAGE_PRICE,
  STUDENT_OVERAGE_PRICE,
  type PlanInstance,
} from "./usage-overage-calculation.helper";
import { formatCurrency } from "@/lib/utils";
import { compareExactMoney, toExactMoneyString } from "@/lib/exact-money";
import { SUBSCRIPTION_LEDGER_CURRENCY } from "@/lib/platform-billing";

// ---------------------------------------------------------------------------
// Single source of truth for overage billing.
//
// Plan limits are read from the SAME persisted template_snapshot.parameters
// keys the rest of the app uses: "max_students" (QUOTA_KEYS.MAX_STUDENTS,
// VendorPlanDialog, plans.ts) and "max_storage_gb" (the key VendorPlanDialog /
// useSubscriptionForm actually author into the snapshot). The display path and
// the invoice mutation MUST compute identical quantities and amounts so the
// owner is billed exactly the total shown on screen.
// ---------------------------------------------------------------------------
function OverageCard({ children }: { children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Usage Overage Management</CardTitle>
        <CardDescription>Monitor and bill for usage exceeding plan limits</CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {children}
      </CardContent>
    </Card>
  );
}

export function UsageOverageManager() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();

  const hasTenant = Boolean(profile?.tenant_id);
  // Generated overage invoices settle in the canonical USD subscription ledger.
  const formatOverageMoney = (amount: unknown) =>
    formatCurrency(amount, SUBSCRIPTION_LEDGER_CURRENCY);

  const usageQuery = useQuery({
    queryKey: ["usage-snapshot", profile?.tenant_id],
    queryFn: fetchLatestUsageSnapshot,
    enabled: hasTenant,
  });

  const planQuery = useQuery({
    queryKey: ["plan-instance", profile?.tenant_id],
    queryFn: async () => {
      const data = await fetchPlanFromSettings();
      if (!data) {
        throw new Error('No active plan found for this tenant. Please contact support.');
      }
      return data as unknown as PlanInstance;
    },
    enabled: hasTenant,
  });

  const inputsLoading = hasTenant && (usageQuery.isFetching || planQuery.isFetching);
  const inputsError = !hasTenant
    ? new Error("No tenant is available for overage billing.")
    : usageQuery.error || planQuery.error;
  const summary = !inputsLoading && !inputsError && usageQuery.data && planQuery.data
    ? calculateOverageSummary(usageQuery.data, planQuery.data)
    : null;

  const generateOverageInvoiceMutation = useMutation({
    mutationFn: async () => {
      if (!profile?.tenant_id) throw new Error("No tenant ID");
      if (!summary) {
        throw new Error("Verified usage and plan limits are not loaded.");
      }
      if (summary.studentOverage === 0 && summary.storageOverage === 0) {
        throw new Error("No overages detected. Usage within plan limits.");
      }

      // OverageInvoiceItemDto validates unit_price/amount with @IsExactMoney:
      // money crosses the wire as an exact decimal string, never a JSON
      // number. calculateOverageSummary already bounds each cost to 2dp, so a
      // refusal here means the computation drifted — fail the mutation rather
      // than bill a re-rounded figure.
      return await generateOverageInvoice({
        tenantId: profile.tenant_id,
        items: [
          ...(summary.studentOverage > 0 ? [{
            description: `Student Overage (${summary.studentOverage} students over ${summary.studentLimit} limit)`,
            quantity: summary.studentOverage,
            unit_price: toExactMoneyString(STUDENT_OVERAGE_PRICE, "unit_price"),
            amount: toExactMoneyString(summary.studentOverageCost),
          }] : []),
          ...(summary.storageOverage > 0 ? [{
            description: `Storage Overage (${summary.storageOverage.toFixed(2)} GB over ${summary.storageLimit} GB limit)`,
            quantity: summary.storageOverage,
            unit_price: toExactMoneyString(STORAGE_OVERAGE_PRICE, "unit_price"),
            amount: toExactMoneyString(summary.storageOverageCost),
          }] : []),
        ],
      });
    },
    onSuccess: () => {
      toast.success("Overage invoice generated successfully");
      return queryClient.invalidateQueries({ queryKey: ["subscription-invoices"] });
    },
    onError: (error: Error) => {
      toast.error(`Failed to generate invoice: ${error.message}`);
    },
  });

  if (inputsLoading) {
    return (
      <OverageCard>
        <Box role="status" sx={{ textAlign: 'center', py: 2, color: 'text.secondary' }}>
          Loading verified usage and plan limits…
        </Box>
        <Button disabled sx={{ width: '100%' }}>
          <AttachMoneyIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Generate Overage Invoice
        </Button>
      </OverageCard>
    );
  }

  if (inputsError || !summary) {
    return (
      <OverageCard>
        <Alert variant="destructive" role="alert">
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            <strong>Billing data unavailable</strong>
            <Box component="p" sx={{ mt: 0.5 }}>
              Verified usage and plan limits could not be loaded. Invoice generation is blocked.
            </Box>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void Promise.all([usageQuery.refetch(), planQuery.refetch()])}
              sx={{ mt: 1 }}
            >
              Retry billing data
            </Button>
          </AlertDescription>
        </Alert>
        <Button disabled sx={{ width: '100%' }}>
          <AttachMoneyIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Generate Overage Invoice
        </Button>
      </OverageCard>
    );
  }

  const {
    studentLimit, currentStudents, studentOverage, studentOverageCost,
    storageLimit, currentStorage, storageOverage, storageOverageCost, totalOverage,
  } = summary;
  const hasOverage = compareExactMoney(totalOverage, "0.00") === 1;

  return (
    <OverageCard>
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
                  {formatOverageMoney(studentOverageCost)}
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
                  {formatOverageMoney(storageOverageCost)}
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
                  {formatOverageMoney(totalOverage)}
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
    </OverageCard>
  );
}
