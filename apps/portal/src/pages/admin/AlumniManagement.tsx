/**
 * Alumni Management
 * Track and manage school alumni records
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import SchoolIcon from "@mui/icons-material/School";
import AddIcon from "@mui/icons-material/Add";
import WorkIcon from "@mui/icons-material/Work";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { useAlumni, useCreateAlumni, useAlumniStats } from "@/hooks/useAlumni";
import { useQuery } from "@tanstack/react-query";
import { fetchStudentsBasicList } from "@/lib/api/students";

import Box from "@mui/material/Box";

// Field names must match what lib/api/alumni-mapper derives. `current_employer`
// and `location` were invented names for columns that do not exist anywhere, so
// the Employer and Location cells printed "-" on every row and the Employed
// card counted 0 — the real values are the joined alumni_employment company_name
// and current_city + current_country, exposed as current_company /
// current_location.
interface Alumni {
  id: string; full_name?: string | null; current_email?: string | null; current_phone?: string | null;
  graduation_year: number; current_occupation?: string | null; current_company?: string | null;
  current_location?: string | null; status?: string | null;
}

const emptyForm = { student_id: "", current_email: "", graduation_year: new Date().getFullYear() };

export default function AlumniManagement() {
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newAlumni, setNewAlumni] = useState(emptyForm);

  const { data: alumni, isLoading, error, refetch: refetchAlumni } = useAlumni();
  const { data: stats, error: statsError, refetch: refetchStats } = useAlumniStats();
  const { data: students = [], error: studentsError, refetch: refetchStudents } = useQuery({
    queryKey: ["students-basic-list"],
    queryFn: fetchStudentsBasicList,
  });
  const createAlumni = useCreateAlumni();

  const handleCreate = () => {
    // CreateAlumniDto requires a real student_id (UUID FK) and graduation_year;
    // current_email is the only contact field the DTO accepts (optional).
    createAlumni.mutate(
      {
        student_id: newAlumni.student_id,
        graduation_year: newAlumni.graduation_year,
        ...(newAlumni.current_email.trim() ? { current_email: newAlumni.current_email.trim() } : {}),
      },
      {
        onSuccess: () => { setShowCreateDialog(false); setNewAlumni(emptyForm); },
      },
    );
  };

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
  }

  // INV-TRUTH-001: an alumni, KPI, or student-directory outage is not an
  // empty alumni register and must not present an empty registration selector.
  const readError = error ?? statsError ?? studentsError;
  if (readError) {
    return (
      <ErrorState
        error={readError}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => { void Promise.all([refetchAlumni(), refetchStats(), refetchStudents()]); }}
      />
    );
  }
  const typedAlumni = (alumni || []) as Alumni[];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <PageHeader title="Alumni Management" description="Track and manage school alumni" />
        <Button onClick={() => setShowCreateDialog(true)} aria-label="Register new alumni">
            <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Add Alumni
        </Button>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Alumni</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{stats?.totalAlumni || typedAlumni.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active Alumni</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{stats?.activeAlumni || 0}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Employed</CardTitle>
            <WorkIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedAlumni.filter(a => a.current_company).length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Contributions</CardTitle>
            <SchoolIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{stats?.totalContributions || 0}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Alumni Records</CardTitle><CardDescription>{typedAlumni.length} alumni registered</CardDescription></CardHeader>
        <CardContent>
          {typedAlumni.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead><TableHead>Year</TableHead><TableHead>Occupation</TableHead>
                  <TableHead>Employer</TableHead><TableHead>Location</TableHead><TableHead sx={{ textAlign: 'center' }}>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {typedAlumni.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{a.full_name || "-"}</TableCell>
                    <TableCell>{a.graduation_year}</TableCell>
                    <TableCell>{a.current_occupation || "-"}</TableCell>
                    <TableCell>{a.current_company || "-"}</TableCell>
                    <TableCell>{a.current_location || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge variant={a.status === "active" ? "default" : "secondary"}>{a.status || "active"}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><SchoolIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No alumni records</p></Box>
          )}
        </CardContent>
      </Card>

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Alumni</DialogTitle></DialogHeader>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Student</Label>
              <Select value={newAlumni.student_id} onValueChange={(v) => setNewAlumni({ ...newAlumni, student_id: v })}>
                <SelectTrigger aria-label="Select student"><SelectValue placeholder="Select a student" /></SelectTrigger>
                <SelectContent>
                  {students.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.full_name}{s.admission_number ? ` (${s.admission_number})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Email</Label><Input type="email" value={newAlumni.current_email} onChange={(e) => setNewAlumni({ ...newAlumni, current_email: e.target.value })} /></Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}><Label>Graduation Year</Label><Input type="number" value={newAlumni.graduation_year} onChange={(e) => setNewAlumni({ ...newAlumni, graduation_year: parseInt(e.target.value) || new Date().getFullYear() })} /></Box>
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)} aria-label="Cancel addition">Cancel</Button>
            <Button onClick={handleCreate} disabled={!newAlumni.student_id || createAlumni.isPending} aria-label="Confirm add alumni">
                {createAlumni.isPending ? "Adding..." : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
