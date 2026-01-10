/**
 * Clinic Visits Dashboard
 * View and manage clinic visits
 */

import LocalHospitalIcon from "@mui/icons-material/LocalHospital";
import { ErrorState } from "@/components/shared/ErrorState";
import PersonIcon from "@mui/icons-material/Person";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningIcon from "@mui/icons-material/Warning";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useClinicVisits } from "@/hooks/useClinicVisits";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface ClinicVisit { id: string; student_id: string; visit_date: string; visit_time?: string; reason: string; treatment?: string; status: string; student?: { first_name?: string; last_name?: string; admission_number?: string } }

export default function ClinicVisitsDashboard() {
  const { t } = useTranslation('pages');
  const { data: visits, isLoading, error: visitsError } = useClinicVisits();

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
  const typedVisits = (visits || []) as ClinicVisit[];
  const observation = typedVisits.filter(v => v.status === "observation");
  const discharged = typedVisits.filter(v => v.status === "discharged");
  const referred = typedVisits.filter(v => v.status === "referred");

  const statusColors: Record<string, string> = { observation: "bg-yellow-100 text-yellow-800", discharged: "bg-green-100 text-green-800", admitted: "bg-red-100 text-red-800", referred: "bg-blue-100 text-blue-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Clinic Visits" description="View and manage clinic visits" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Visits</CardTitle>
            <LocalHospitalIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedVisits.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">In Observation</CardTitle>
            <WarningIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{observation.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Discharged</CardTitle>
            <CheckCircleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{discharged.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Referred</CardTitle>
            <PersonIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-blue-600">{referred.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Recent Visits</CardTitle><CardDescription>{typedVisits.length} visits</CardDescription></CardHeader>
        <CardContent>
          {typedVisits.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Student</TableHead><TableHead>Reason</TableHead><TableHead>Treatment</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedVisits.slice(0, 20).map((v) => (
                  <TableRow key={v.id}>
                    <TableCell>{format(new Date(v.visit_date), "MMM d, yyyy")}</TableCell>
                    <TableCell className="font-medium">{v.student ? `${v.student.first_name} ${v.student.last_name}` : v.student_id}</TableCell>
                    <TableCell>{v.reason}</TableCell>
                    <TableCell>{v.treatment || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[v.status] || ""}>{v.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><LocalHospitalIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No clinic visits</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
