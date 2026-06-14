/**
 * Medical Records Manager
 * View and manage student medical records
 */

import MedicalServicesIcon from "@mui/icons-material/MedicalServices";
import { ErrorState } from "@/components/shared/ErrorState";
import PersonIcon from "@mui/icons-material/Person";
import LocalHospitalIcon from "@mui/icons-material/LocalHospital";
import HealthAndSafetyIcon from "@mui/icons-material/HealthAndSafety";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useMedicalRecords } from "@/hooks/useMedicalRecords";

import Box from "@mui/material/Box";

interface MedicalRecord { id?: string; student_id: string; blood_group?: string; known_allergies?: string; medical_conditions?: string; emergency_medical_contact?: string; students?: { first_name?: string; last_name?: string } }

export default function MedicalRecordsManager() {
  const { data: records, isLoading, error, } = useMedicalRecords();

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
  const typedRecords = (records || []) as MedicalRecord[];
  const withAllergies = typedRecords.filter(r => r.known_allergies);
  const withConditions = typedRecords.filter(r => r.medical_conditions);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Medical Records Manager" description="View and manage student medical records" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Records</CardTitle>
            <MedicalServicesIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedRecords.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>With Allergies</CardTitle>
            <HealthAndSafetyIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'red.600' }}>{withAllergies.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Chronic Conditions</CardTitle>
            <LocalHospitalIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{withConditions.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Complete Records</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedRecords.filter(r => r.emergency_medical_contact).length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Medical Records</CardTitle><CardDescription>{typedRecords.length} records</CardDescription></CardHeader>
        <CardContent>
          {typedRecords.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Blood Type</TableHead><TableHead>Allergies</TableHead><TableHead>Conditions</TableHead><TableHead>Emergency Contact</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedRecords.slice(0, 25).map((record) => (
                  <TableRow key={record.id || record.student_id}>
                    <TableCell sx={{ fontWeight: 500 }}>{record.students ? `${record.students.first_name ?? ""} ${record.students.last_name ?? ""}`.trim() || record.student_id : record.student_id}</TableCell>
                    <TableCell><Badge variant="outline">{record.blood_group || "-"}</Badge></TableCell>
                    <TableCell>{record.known_allergies ? <Badge sx={{ bgcolor: 'error.light', color: 'error.main' }}>{record.known_allergies}</Badge> : "-"}</TableCell>
                    <TableCell>{record.medical_conditions ? <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>{record.medical_conditions}</Badge> : "-"}</TableCell>
                    <TableCell>{record.emergency_medical_contact || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><MedicalServicesIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No medical records</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
