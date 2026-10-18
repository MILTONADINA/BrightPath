/**
 * Entitlements Page
 * View subscription entitlements and feature access
 */

import StarIcon from "@mui/icons-material/Star";
import { ErrorState } from "@/components/shared/ErrorState";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import LockIcon from "@mui/icons-material/Lock";
import PaymentIcon from "@mui/icons-material/Payment";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { useEntitlements } from "@/hooks/useEntitlements";
import { getTenantEntitlements } from "@/lib/entitlements/entitlementsService";

import Box from "@mui/material/Box";

interface Entitlement { id: string; feature_key?: string; is_granted?: boolean; limit_value?: number }

/** Rendered wherever an outage means the true value is unknown (INV-TRUTH-001). */
const UNKNOWN = "\u2014";

export default function EntitlementsPage() {
  const { profile } = useAuth();
  const tenantId = profile?.tenant_id;
  const { subscription, planCatalog } = useEntitlements();

  // INV-TRUTH-001. `useEntitlements()` exposes no `error` key, so the page's
  // own `if (error)` guard was unreachable code and a failed read reached the
  // render path as plan facts. This observer shares the hook's query key, so
  // it is the SAME fetch — it just also reads the rejection the hook drops.
  const {
    data: entitlements,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["entitlements", tenantId],
    queryFn: async () => (tenantId ? getTenantEntitlements(tenantId) : []),
    enabled: !!tenantId,
    staleTime: 300000,
  });

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  // Error state — now reachable.
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load entitlements"
        message="Your plan and feature access could not be read. Please try again or contact support."
        retry={() => { void refetch(); }}
      />
    );
  }
  const typedEntitlements = (entitlements || []) as Entitlement[];
  // `subscription` is null both for "no subscription" and for a swallowed read
  // failure (planService.getTenantSubscription catches and returns null), so the
  // plan and status are UNKNOWN rather than "Free" / "Active" — an outage must
  // not print an Enterprise tenant a free plan it would then act on.
  const planUnconfirmed = !planCatalog?.tier_name;
  const statusUnconfirmed = !subscription?.status;
  const granted = typedEntitlements.filter(e => e.is_granted);
  const limited = typedEntitlements.filter(e => e.limit_value !== null && e.limit_value !== undefined);

  const _tierColors: Record<string, string> = { free: "bg-gray-100 text-gray-800", pro: "bg-blue-100 text-blue-800", premium: "bg-purple-100 text-purple-800", enterprise: "bg-yellow-100 text-yellow-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Entitlements" description="View your plan features" />

      {(planUnconfirmed || statusUnconfirmed) && (
        <Box role="status" sx={{ p: 2, borderRadius: 1, border: 1, borderColor: 'warning.main', color: 'warning.dark', fontSize: '0.875rem' }}>
          Your subscription could not be confirmed, so the plan and status above
          are shown as unknown rather than guessed. Reload, or contact support if
          this persists.
        </Box>
      )}

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(4, 1fr)' } }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Plan</CardTitle>
            <StarIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, textTransform: 'capitalize' }}>{planCatalog?.tier_name || UNKNOWN}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Features</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{granted.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Limits</CardTitle>
            <LockIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{limited.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
            <PaymentIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{subscription?.status || UNKNOWN}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Features</CardTitle><CardDescription>{typedEntitlements.length} entitlements</CardDescription></CardHeader>
        <CardContent>
          {typedEntitlements.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Feature</TableHead><TableHead sx={{ textAlign: 'center' }}>Access</TableHead><TableHead sx={{ textAlign: 'center' }}>Limit</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedEntitlements.slice(0, 20).map((e) => (
                  <TableRow key={e.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{e.feature_key?.replace(/_/g, " ") || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{e.is_granted ? <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main', display: 'inline' }} /> : <LockIcon sx={{ height: 20, width: 20, color: 'text.disabled', display: 'inline' }} />}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{e.limit_value !== null && e.limit_value !== undefined ? e.limit_value.toLocaleString() : "∞"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><StarIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No entitlements</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
