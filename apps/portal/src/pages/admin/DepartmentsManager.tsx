/**
 * Departments Manager
 * View and manage school departments
 */

import BusinessIcon from "@mui/icons-material/Business";
import { ErrorState } from "@/components/shared/ErrorState";
import PersonIcon from "@mui/icons-material/Person";
import CircularProgress from "@mui/material/CircularProgress";
import Pagination from "@mui/material/Pagination";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useDepartmentPage } from "@/hooks/useDepartments";
import { useState } from "react";

import Box from "@mui/material/Box";

interface Department { id: string; name: string; code: string; description?: string; head_id?: string }

export default function DepartmentsManager() {
  const [page, setPage] = useState(1);
  const { data: departmentPage, isLoading, error, refetch } = useDepartmentPage(page);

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
        retry={() => void refetch()}
      />
    );
  }
  const typedDepartments = (departmentPage?.data || []) as Department[];
  const summary = departmentPage?.summary ?? { total: 0, withHeads: 0, vacant: 0 };
  const pageCount = Math.max(1, Math.ceil(summary.total / (departmentPage?.meta.limit ?? 25)));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Departments" description="Manage school departments" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total</CardTitle>
            <BusinessIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{summary.total}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>With HOD</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{summary.withHeads}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Vacant</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{summary.vacant}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Departments</CardTitle><CardDescription>{summary.total} departments</CardDescription></CardHeader>
        <CardContent>
          {typedDepartments.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Code</TableHead><TableHead>Description</TableHead><TableHead sx={{ textAlign: 'center' }}>HOD</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedDepartments.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{d.name}</TableCell>
                    <TableCell><Badge sx={{ bgcolor: 'primary.light', color: 'primary.main' }}>{d.code}</Badge></TableCell>
                    <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'text.secondary' }}>{d.description || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{d.head_id ? <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>Assigned</Badge> : <Badge sx={{ bgcolor: 'grey.100', color: 'text.primary' }}>Vacant</Badge>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><BusinessIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No departments</p></Box>)}
          {pageCount > 1 && (
            <Pagination page={page} count={pageCount} onChange={(_, value) => setPage(value)} sx={{ mt: 2, display: 'flex', justifyContent: 'center' }} />
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
