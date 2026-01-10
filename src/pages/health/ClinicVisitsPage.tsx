/**
 * Clinic Visits
 * Track and manage student clinic visits
 */

import LocalHospitalIcon from "@mui/icons-material/LocalHospital";
import { ErrorState } from "@/components/shared/ErrorState";
import PersonIcon from "@mui/icons-material/Person";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useClinicVisits } from "@/hooks/useClinicVisits";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

interface ClinicVisit { id: string; student_id: string; visit_date: string; visit_time: string; reason: string; treatment?: string; status: string; notes?: string; student?: { first_name: string; last_name: string; admission_number: string }; created_at: string; }

export default function ClinicVisitsPage() {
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

  const statusColors: Record<string, string> = { observation: "bg-yellow-100 text-yellow-800", discharged: "bg-green-100 text-green-800", admitted: "bg-red-100 text-red-800", referred: "bg-purple-100 text-purple-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Clinic Visits" description="Track student health center visits" />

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
            <CardTitle className="text-sm font-medium">Under Observation</CardTitle>
            <AccessTimeIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{observation.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Discharged</CardTitle>
            <LocalHospitalIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{discharged.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today</CardTitle>
            <PersonIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedVisits.filter(v => new Date(v.visit_date).toDateString() === new Date().toDateString()).length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Clinic Visits</CardTitle><CardDescription>{typedVisits.length} records</CardDescription></CardHeader>
        <CardContent>
          {typedVisits.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Time</TableHead><TableHead>Student</TableHead><TableHead>Reason</TableHead><TableHead>Treatment</TableHead><TableHead className="text-center">Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedVisits.slice(0, 50).map((visit) => (
                  <TableRow key={visit.id}>
                    <TableCell>{format(new Date(visit.visit_date), "MMM d, yyyy")}</TableCell>
                    <TableCell>{visit.visit_time}</TableCell>
                    <TableCell className="font-medium">{visit.student ? `${visit.student.first_name} ${visit.student.last_name}` : visit.student_id.slice(0, 8)}</TableCell>
                    <TableCell>{visit.reason}</TableCell>
                    <TableCell>{visit.treatment || "-"}</TableCell>
                    <TableCell className="text-center"><Badge className={statusColors[visit.status] || ""}>{visit.status}</Badge></TableCell>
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
