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
import Box from "@mui/material/Box";

interface Tenant { id: string; name: string; subdomain?: string; tier?: string; institution_level?: string; active?: boolean; country_code?: string; created_at: string }

export default function TenantsManager() {
  const { t } = useTranslation('pages');
  const { tenants, isLoading, deleteTenant, error } = useTenants();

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
  const typedTenants = (tenants || []) as Tenant[];
  const activeTenants = typedTenants.filter(t => t.active);
  const tierCounts = typedTenants.reduce((acc: Record<string, number>, t) => { acc[t.tier || "free"] = (acc[t.tier || "free"] || 0) + 1; return acc; }, {});

  const tierColors: Record<string, string> = { free: "bg-gray-100 text-gray-800", gold: "bg-yellow-100 text-yellow-800", silver: "bg-gray-200 text-gray-800", platinum: "bg-purple-100 text-purple-800", diamond: "bg-blue-100 text-blue-800", custom: "bg-green-100 text-green-800" };
  const levelColors: Record<string, string> = { primary: "bg-blue-100 text-blue-800", secondary: "bg-green-100 text-green-800", tvet: "bg-orange-100 text-orange-800", university: "bg-purple-100 text-purple-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Tenants" description="Platform tenant management" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Tenants</CardTitle>
            <BusinessIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedTenants.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
            <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{activeTenants.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Gold+</CardTitle>
            <BusinessIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{(tierCounts.gold || 0) + (tierCounts.platinum || 0) + (tierCounts.diamond || 0)}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Free</CardTitle>
            <BusinessIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'gray.600' }}>{tierCounts.free || 0}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Tenants</CardTitle><CardDescription>{typedTenants.length} tenants</CardDescription></CardHeader>
        <CardContent>
          {typedTenants.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Subdomain</TableHead><TableHead sx={{ textAlign: 'center' }}>Tier</TableHead><TableHead sx={{ textAlign: 'center' }}>Level</TableHead><TableHead sx={{ textAlign: 'center' }}>Active</TableHead><TableHead>Created</TableHead><TableHead sx={{ textAlign: 'center' }}>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedTenants.slice(0, 15).map((t) => (
                  <TableRow key={t.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{t.name}</TableCell>
                    <TableCell>{t.subdomain || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={tierColors[t.tier || "free"] || ""}>{t.tier || "free"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={levelColors[t.institution_level || ""] || ""}>{t.institution_level || "-"}</Badge></TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{t.active ? <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main', display: 'inline' }} /> : <CancelIcon sx={{ height: 20, width: 20, color: 'error.main', display: 'inline' }} />}</TableCell>
                    <TableCell>{format(new Date(t.created_at), "MMM d, yyyy")}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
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
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><BusinessIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No tenants</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
