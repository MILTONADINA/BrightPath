/**
 * Medical Records
 * View and manage student medical records
 */

import LocalHospitalIcon from "@mui/icons-material/LocalHospital";
import { ErrorState } from "@/components/shared/ErrorState";
import PersonIcon from "@mui/icons-material/Person";
import WarningIcon from "@mui/icons-material/Warning";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useMedicalRecords } from "@/hooks/useMedicalRecords";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface MedicalRecord { id: string; student_id: string; blood_type?: string; allergies?: string; chronic_conditions?: string; emergency_contact?: string; insurance_provider?: string; medical_notes?: string; created_at: string; students?: { first_name: string; last_name: string }; }

export default function MedicalRecordsPage() {
  const { t } = useTranslation('pages');
  const { data: records, isLoading, error: recordsError } = useMedicalRecords();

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
  const typedRecords = (records || []) as unknown as MedicalRecord[];
  const withAllergies = typedRecords.filter(r => r.allergies && r.allergies.trim().length > 0);
  const withConditions = typedRecords.filter(r => r.chronic_conditions && r.chronic_conditions.trim().length > 0);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Medical Records" description="View student health information" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Records</CardTitle>
            <LocalHospitalIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedRecords.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>With Allergies</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{withAllergies.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Chronic Conditions</CardTitle>
            <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{withConditions.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>With Insurance</CardTitle>
            <LocalHospitalIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedRecords.filter(r => r.insurance_provider).length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Student Medical Records</CardTitle><CardDescription>{typedRecords.length} records</CardDescription></CardHeader>
        <CardContent>
          {typedRecords.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Blood Type</TableHead><TableHead>Allergies</TableHead><TableHead>Conditions</TableHead><TableHead>Insurance</TableHead><TableHead>Updated</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedRecords.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell sx={{ fontWeight: 500 }}><Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />{record.students ? `${record.students.first_name} ${record.students.last_name}` : record.student_id}</Box></TableCell>
                    <TableCell>{record.blood_type ? <Badge variant="outline">{record.blood_type}</Badge> : "-"}</TableCell>
                    <TableCell>{record.allergies ? <Badge variant="destructive" sx={{ fontSize: '0.75rem' }}>{record.allergies.length > 20 ? record.allergies.substring(0, 20) + "..." : record.allergies}</Badge> : "-"}</TableCell>
                    <TableCell>{record.chronic_conditions ? <Box component="span" sx={{ fontSize: '0.875rem' }}>{record.chronic_conditions.length > 25 ? record.chronic_conditions.substring(0, 25) + "..." : record.chronic_conditions}</Box> : "-"}</TableCell>
                    <TableCell>{record.insurance_provider || "-"}</TableCell>
                    <TableCell>{format(new Date(record.created_at), "MMM d, yyyy")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><LocalHospitalIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No medical records</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
