/**
 * Subscription Plans Manager
 * Manage subscription plans for platform
 */

import StarIcon from "@mui/icons-material/Star";
import { ErrorState } from "@/components/shared/ErrorState";
import { IconButton, Tooltip } from "@mui/material";

import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

import { useSubscriptionPlans, useDeleteSubscriptionPlan } from "@/hooks/useSubscriptionManagement";

import Box from "@mui/material/Box";
import { formatMoneyWithCurrencySymbol } from '@/lib/currency-code-display';
import { PLAN_CATALOG_CURRENCY } from '@/lib/platform-billing';

interface SubscriptionPlan { id: string; name: string; description?: string | null; price_monthly: number | null; price_annually: number | null; is_active: boolean; max_users?: number | null; tier?: string; code?: string; max_students?: number | null; max_staff?: number | null; features?: unknown; limits?: Record<string, number>; created_at?: string | null; updated_at?: string | null }

export default function SubscriptionPlansManager() {
  const { data: plans, isLoading, error, } = useSubscriptionPlans();
  const deletePlan = useDeleteSubscriptionPlan();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
  const typedPlans = (plans || []) as SubscriptionPlan[];
  const activePlans = typedPlans.filter(p => p.is_active);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Subscription Plans" description="Manage subscription plans" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Plans</CardTitle>
            <StarIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedPlans.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <StarIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{activePlans.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Inactive</CardTitle>
            <StarIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'gray.600' }}>{typedPlans.length - activePlans.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Plans</CardTitle><CardDescription>{typedPlans.length} subscription plans</CardDescription></CardHeader>
        <CardContent>
          {typedPlans.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Description</TableHead><TableHead sx={{ textAlign: 'right' }}>Monthly</TableHead><TableHead sx={{ textAlign: 'right' }}>Annual</TableHead><TableHead sx={{ textAlign: 'center' }}>Users</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedPlans.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{p.name}</TableCell>
                    <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.description || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>{formatMoneyWithCurrencySymbol(p.price_monthly ?? '0.00', PLAN_CATALOG_CURRENCY)}</TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>{formatMoneyWithCurrencySymbol(p.price_annually ?? '0.00', PLAN_CATALOG_CURRENCY)}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{p.max_users || "∞"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={p.is_active ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>{p.is_active ? "Active" : "Inactive"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Tooltip title="Delete Plan">
                        <IconButton
                          size="small"
                          onClick={() => deletePlan.mutate(p.id)}
                          color="error"
                          aria-label={`Delete ${p.name}`}
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><StarIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No plans</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
