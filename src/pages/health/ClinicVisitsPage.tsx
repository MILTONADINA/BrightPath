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
import Box from "@mui/material/Box";

interface ClinicVisit { id: string; student_id: string; visit_date: string; visit_time: string; reason: string; treatment?: string; status: string; notes?: string; student?: { first_name: string; last_name: string; admission_number: string }; created_at: string; }

export default function ClinicVisitsPage() {
  const { t } = useTranslation('pages');
  const { data: visits, isLoading, error: visitsError } = useClinicVisits();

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
  const typedVisits = (visits || []) as ClinicVisit[];
  const observation = typedVisits.filter(v => v.status === "observation");
  const discharged = typedVisits.filter(v => v.status === "discharged");

  const statusColors: Record<string, string> = { observation: "bg-yellow-100 text-yellow-800", discharged: "bg-green-100 text-green-800", admitted: "bg-red-100 text-red-800", referred: "bg-purple-100 text-purple-800" };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Clinic Visits" description="Track student health center visits" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Visits</CardTitle>
            <LocalHospitalIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedVisits.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Under Observation</CardTitle>
            <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{observation.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Discharged</CardTitle>
            <LocalHospitalIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{discharged.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Today</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedVisits.filter(v => new Date(v.visit_date).toDateString() === new Date().toDateString()).length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Clinic Visits</CardTitle><CardDescription>{typedVisits.length} records</CardDescription></CardHeader>
        <CardContent>
          {typedVisits.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Time</TableHead><TableHead>Student</TableHead><TableHead>Reason</TableHead><TableHead>Treatment</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedVisits.slice(0, 50).map((visit) => (
                  <TableRow key={visit.id}>
                    <TableCell>{format(new Date(visit.visit_date), "MMM d, yyyy")}</TableCell>
                    <TableCell>{visit.visit_time}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{visit.student ? `${visit.student.first_name} ${visit.student.last_name}` : visit.student_id.slice(0, 8)}</TableCell>
                    <TableCell>{visit.reason}</TableCell>
                    <TableCell>{visit.treatment || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={statusColors[visit.status] || ""}>{visit.status}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><LocalHospitalIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No clinic visits</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
