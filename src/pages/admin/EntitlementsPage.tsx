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
import { Badge } from "@/components/ui/badge";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface Entitlement { id: string; feature_key?: string; is_granted?: boolean; limit_value?: number }

export default function EntitlementsPage() {
  const { t } = useTranslation('pages');
  const { subscription, planCatalog, entitlements, isLoading, error } = useEntitlements();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedEntitlements = (entitlements || []) as Entitlement[];
  const granted = typedEntitlements.filter(e => e.is_granted);
  const limited = typedEntitlements.filter(e => e.limit_value !== null && e.limit_value !== undefined);

  const tierColors: Record<string, string> = { free: "bg-gray-100 text-gray-800", pro: "bg-blue-100 text-blue-800", premium: "bg-purple-100 text-purple-800", enterprise: "bg-yellow-100 text-yellow-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Entitlements" description="View your plan features" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Plan</CardTitle>
            <StarIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, textTransform: 'capitalize' }}>{planCatalog?.tier_name || "Free"}</Box></CardContent>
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
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{subscription?.status || "Active"}</Box></CardContent>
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
