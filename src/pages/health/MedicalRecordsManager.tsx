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
import { useTranslation } from "react-i18next";

interface MedicalRecord { id?: string; student_id: string; blood_type?: string; allergies?: string; chronic_conditions?: string; emergency_contact_name?: string; emergency_contact_phone?: string; students?: { profiles?: { full_name?: string } } }

export default function MedicalRecordsManager() {
  const { t } = useTranslation('pages');
  const { data: records, isLoading, error: recordsError } = useMedicalRecords();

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
  const typedRecords = (records || []) as MedicalRecord[];
  const withAllergies = typedRecords.filter(r => r.allergies);
  const withConditions = typedRecords.filter(r => r.chronic_conditions);

  return (
    <div className="space-y-6">
      <PageHeader title="Medical Records Manager" description="View and manage student medical records" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Records</CardTitle>
            <MedicalServicesIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedRecords.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">With Allergies</CardTitle>
            <HealthAndSafetyIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{withAllergies.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Chronic Conditions</CardTitle>
            <LocalHospitalIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-yellow-600">{withConditions.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Complete Records</CardTitle>
            <PersonIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedRecords.filter(r => r.emergency_contact_phone).length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Medical Records</CardTitle><CardDescription>{typedRecords.length} records</CardDescription></CardHeader>
        <CardContent>
          {typedRecords.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Blood Type</TableHead><TableHead>Allergies</TableHead><TableHead>Conditions</TableHead><TableHead>Emergency Contact</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedRecords.slice(0, 25).map((record) => (
                  <TableRow key={record.id || record.student_id}>
                    <TableCell className="font-medium">{record.students?.profiles?.full_name || record.student_id}</TableCell>
                    <TableCell><Badge variant="outline">{record.blood_type || "-"}</Badge></TableCell>
                    <TableCell>{record.allergies ? <Badge className="bg-red-100 text-red-800">{record.allergies}</Badge> : "-"}</TableCell>
                    <TableCell>{record.chronic_conditions ? <Badge className="bg-yellow-100 text-yellow-800">{record.chronic_conditions}</Badge> : "-"}</TableCell>
                    <TableCell>{record.emergency_contact_name ? `${record.emergency_contact_name} (${record.emergency_contact_phone || "N/A"})` : "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><MedicalServicesIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No medical records</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
