/**
 * Departments Manager
 * View and manage school departments
 */

import BusinessIcon from "@mui/icons-material/Business";
import { ErrorState } from "@/components/shared/ErrorState";
import PersonIcon from "@mui/icons-material/Person";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useDepartments } from "@/hooks/useDepartments";
import { useTranslation } from "react-i18next";

interface Department { id: string; name: string; code: string; description?: string; head_id?: string }

export default function DepartmentsManager() {
  const { t } = useTranslation('pages');
  const { data: departments, isLoading, error: departmentsError } = useDepartments();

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
  const typedDepartments = (departments || []) as Department[];
  const withHeads = typedDepartments.filter(d => d.head_id);

  return (
    <div className="space-y-6">
      <PageHeader title="Departments" description="Manage school departments" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <BusinessIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedDepartments.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">With HOD</CardTitle>
            <PersonIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{withHeads.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Vacant</CardTitle>
            <PersonIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{typedDepartments.length - withHeads.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Departments</CardTitle><CardDescription>{typedDepartments.length} departments</CardDescription></CardHeader>
        <CardContent>
          {typedDepartments.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Code</TableHead><TableHead>Description</TableHead><TableHead className="text-center">HOD</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedDepartments.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-medium">{d.name}</TableCell>
                    <TableCell><Badge className="bg-blue-100 text-blue-800">{d.code}</Badge></TableCell>
                    <TableCell className="max-w-[200px] truncate text-muted-foreground">{d.description || "-"}</TableCell>
                    <TableCell className="text-center">{d.head_id ? <Badge className="bg-green-100 text-green-800">Assigned</Badge> : <Badge className="bg-gray-100 text-gray-800">Vacant</Badge>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><BusinessIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No departments</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
