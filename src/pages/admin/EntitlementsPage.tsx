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

interface Entitlement { id: string; feature_key?: string; is_granted?: boolean; limit_value?: number }

export default function EntitlementsPage() {
  const { t } = useTranslation('pages');
  const { subscription, planCatalog, entitlements, isLoading, error } = useEntitlements();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
    <div className="space-y-6">
      <PageHeader title="Entitlements" description="View your plan features" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Plan</CardTitle>
            <StarIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold capitalize">{planCatalog?.tier_name || "Free"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Features</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{granted.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Limits</CardTitle>
            <LockIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{limited.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            <PaymentIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{subscription?.status || "Active"}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Features</CardTitle><CardDescription>{typedEntitlements.length} entitlements</CardDescription></CardHeader>
        <CardContent>
          {typedEntitlements.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Feature</TableHead><TableHead className="text-center">Access</TableHead><TableHead className="text-center">Limit</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedEntitlements.slice(0, 20).map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-medium">{e.feature_key?.replace(/_/g, " ") || "-"}</TableCell>
                    <TableCell className="text-center">{e.is_granted ? <CheckCircleIcon className="h-5 w-5 text-green-500 inline" /> : <LockIcon className="h-5 w-5 text-gray-400 inline" />}</TableCell>
                    <TableCell className="text-center">{e.limit_value !== null && e.limit_value !== undefined ? e.limit_value.toLocaleString() : "∞"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><StarIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No entitlements</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
