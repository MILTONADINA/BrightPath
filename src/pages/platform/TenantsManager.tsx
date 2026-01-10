/**
 * Tenants Manager
 * Platform admin interface to manage tenants/schools
 */

import { IconButton, Tooltip } from "@mui/material";
import BusinessIcon from "@mui/icons-material/Business";
import { ErrorState } from "@/components/shared/ErrorState";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import DeleteIcon from "@mui/icons-material/Delete";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useTenants } from "@/hooks/useTenants";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface Tenant { id: string; name: string; subdomain?: string; tier?: string; institution_level?: string; active?: boolean; country_code?: string; created_at: string }

export default function TenantsManager() {
  const { t } = useTranslation('pages');
  const { tenants, isLoading, deleteTenant, error } = useTenants();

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
  const typedTenants = (tenants || []) as Tenant[];
  const activeTenants = typedTenants.filter(t => t.active);
  const tierCounts = typedTenants.reduce((acc: Record<string, number>, t) => { acc[t.tier || "free"] = (acc[t.tier || "free"] || 0) + 1; return acc; }, {});

  const tierColors: Record<string, string> = { free: "bg-gray-100 text-gray-800", gold: "bg-yellow-100 text-yellow-800", silver: "bg-gray-200 text-gray-800", platinum: "bg-purple-100 text-purple-800", diamond: "bg-blue-100 text-blue-800", custom: "bg-green-100 text-green-800" };
  const levelColors: Record<string, string> = { primary: "bg-blue-100 text-blue-800", secondary: "bg-green-100 text-green-800", tvet: "bg-orange-100 text-orange-800", university: "bg-purple-100 text-purple-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Tenants" description="Platform tenant management" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Tenants</CardTitle>
            <BusinessIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedTenants.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{activeTenants.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Gold+</CardTitle>
            <BusinessIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{(tierCounts.gold || 0) + (tierCounts.platinum || 0) + (tierCounts.diamond || 0)}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Free</CardTitle>
            <BusinessIcon className="h-4 w-4 text-gray-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-gray-600">{tierCounts.free || 0}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Tenants</CardTitle><CardDescription>{typedTenants.length} tenants</CardDescription></CardHeader>
        <CardContent>
          {typedTenants.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Subdomain</TableHead><TableHead className="text-center">Tier</TableHead><TableHead className="text-center">Level</TableHead><TableHead className="text-center">Active</TableHead><TableHead>Created</TableHead><TableHead className="text-center">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedTenants.slice(0, 15).map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.name}</TableCell>
                    <TableCell>{t.subdomain || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={tierColors[t.tier || "free"] || ""}>{t.tier || "free"}</Badge></TableCell>
                    <TableCell className="text-center"><Badge className={levelColors[t.institution_level || ""] || ""}>{t.institution_level || "-"}</Badge></TableCell>
                    <TableCell className="text-center">{t.active ? <CheckCircleIcon className="h-5 w-5 text-green-500 inline" /> : <CancelIcon className="h-5 w-5 text-red-500 inline" />}</TableCell>
                    <TableCell>{format(new Date(t.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell className="text-center">
                      <Tooltip title="Delete Tenant">
                        <IconButton
                          size="small"
                          onClick={() => deleteTenant.mutate(t.id)}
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
          ) : (<div className="text-center py-12 text-muted-foreground"><BusinessIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No tenants</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
