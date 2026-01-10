/**
 * Subscription Plans Manager
 * Manage subscription plans for platform
 */

import StarIcon from "@mui/icons-material/Star";
import { ErrorState } from "@/components/shared/ErrorState";
import { IconButton, Tooltip } from "@mui/material";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useSubscriptionPlans, useDeleteSubscriptionPlan } from "@/hooks/useSubscriptionManagement";
import { useTranslation } from "react-i18next";

interface SubscriptionPlan { id: string; name: string; description?: string; price_monthly?: number; price_annually?: number; is_active?: boolean; max_users?: number }

export default function SubscriptionPlansManager() {
  const { t } = useTranslation('pages');
  const { data: plans, isLoading, error: plansError } = useSubscriptionPlans();
  const deletePlan = useDeleteSubscriptionPlan();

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
  const typedPlans = (plans || []) as SubscriptionPlan[];
  const activePlans = typedPlans.filter(p => p.is_active);

  return (
    <div className="space-y-6">
      <PageHeader title="Subscription Plans" description="Manage subscription plans" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Plans</CardTitle>
            <StarIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedPlans.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <StarIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{activePlans.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Inactive</CardTitle>
            <StarIcon className="h-4 w-4 text-gray-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-gray-600">{typedPlans.length - activePlans.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Plans</CardTitle><CardDescription>{typedPlans.length} subscription plans</CardDescription></CardHeader>
        <CardContent>
          {typedPlans.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Description</TableHead><TableHead className="text-right">Monthly</TableHead><TableHead className="text-right">Annual</TableHead><TableHead className="text-center">Users</TableHead><TableHead className="text-center">Status</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedPlans.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="max-w-[200px] truncate">{p.description || "-"}</TableCell>
                    <TableCell className="text-right">${p.price_monthly?.toLocaleString() || 0}</TableCell>
                    <TableCell className="text-right">${p.price_annually?.toLocaleString() || 0}</TableCell>
                    <TableCell className="text-center">{p.max_users || "∞"}</TableCell>
                    <TableCell className="text-center"><Badge className={p.is_active ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}>{p.is_active ? "Active" : "Inactive"}</Badge></TableCell>
                    <TableCell className="text-center">
                      <Tooltip title="Delete Plan">
                        <IconButton
                          size="small"
                          onClick={() => deletePlan.mutate(p.id)}
                          color="error"
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><StarIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No plans</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
