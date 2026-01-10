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

interface MedicalRecord { id: string; student_id: string; blood_type?: string; allergies?: string; chronic_conditions?: string; emergency_contact?: string; insurance_provider?: string; medical_notes?: string; created_at: string; students?: { first_name: string; last_name: string }; }

export default function MedicalRecordsPage() {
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
  const typedRecords = (records || []) as unknown as MedicalRecord[];
  const withAllergies = typedRecords.filter(r => r.allergies && r.allergies.trim().length > 0);
  const withConditions = typedRecords.filter(r => r.chronic_conditions && r.chronic_conditions.trim().length > 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Medical Records" description="View student health information" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Records</CardTitle>
            <LocalHospitalIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedRecords.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">With Allergies</CardTitle>
            <WarningIcon className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-red-600">{withAllergies.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Chronic Conditions</CardTitle>
            <WarningIcon className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-orange-600">{withConditions.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">With Insurance</CardTitle>
            <LocalHospitalIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedRecords.filter(r => r.insurance_provider).length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Student Medical Records</CardTitle><CardDescription>{typedRecords.length} records</CardDescription></CardHeader>
        <CardContent>
          {typedRecords.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Student</TableHead><TableHead>Blood Type</TableHead><TableHead>Allergies</TableHead><TableHead>Conditions</TableHead><TableHead>Insurance</TableHead><TableHead>Updated</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedRecords.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="font-medium"><div className="flex items-center gap-2"><PersonIcon className="h-4 w-4 text-muted-foreground" />{record.students ? `${record.students.first_name} ${record.students.last_name}` : record.student_id}</div></TableCell>
                    <TableCell>{record.blood_type ? <Badge variant="outline">{record.blood_type}</Badge> : "-"}</TableCell>
                    <TableCell>{record.allergies ? <Badge variant="destructive" className="text-xs">{record.allergies.length > 20 ? record.allergies.substring(0, 20) + "..." : record.allergies}</Badge> : "-"}</TableCell>
                    <TableCell>{record.chronic_conditions ? <span className="text-sm">{record.chronic_conditions.length > 25 ? record.chronic_conditions.substring(0, 25) + "..." : record.chronic_conditions}</span> : "-"}</TableCell>
                    <TableCell>{record.insurance_provider || "-"}</TableCell>
                    <TableCell>{format(new Date(record.created_at), "MMM d, yyyy")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><LocalHospitalIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No medical records</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
