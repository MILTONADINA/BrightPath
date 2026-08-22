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
import { useQuery } from "@tanstack/react-query";
import { fetchStudentsBasicList } from "@/lib/api/students";
import { useMemo } from "react";

import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";
import { tenantToday } from "@/lib/date/tenant-day";
import { useTenantConfig } from "@/hooks/useTenantConfig";

// clinic_visits has no Prisma student relation (deliberate — the nurse UI joins
// student data client-side). The list endpoint returns `complaint`, not `reason`.
interface ClinicVisit { id: string; student_id: string; visit_date: string; visit_time: string; complaint: string; treatment?: string; status: string; notes?: string; created_at: string; }

export default function ClinicVisitsPage() {
  const { locale } = useTenantConfig();
  const today = tenantToday(locale.timezone);
  const { data: visits, isLoading, error, } = useClinicVisits();
  const { data: students = [] } = useQuery({ queryKey: ["students-basic-list"], queryFn: fetchStudentsBasicList });
  const studentNames = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of students) m.set(s.id, s.full_name);
    return m;
  }, [students]);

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
  const typedVisits = (visits || []) as ClinicVisit[];
  const observation = typedVisits.filter(v => v.status === "observation");
  const discharged = typedVisits.filter(v => v.status === "discharged");

  const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = { observation: "warning", discharged: "success", admitted: "destructive", referred: "secondary" };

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
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedVisits.filter((visit) => visit.visit_date.slice(0, 10) === today).length}</Box></CardContent>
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
                    <TableCell>{formatDbDate(visit.visit_date, "MMM d, yyyy")}</TableCell>
                    <TableCell>{visit.visit_time}</TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{studentNames.get(visit.student_id) || visit.student_id.slice(0, 8)}</TableCell>
                    <TableCell>{visit.complaint}</TableCell>
                    <TableCell>{visit.treatment || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={statusColors[visit.status] || "outline"}>{visit.status}</Badge></TableCell>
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
