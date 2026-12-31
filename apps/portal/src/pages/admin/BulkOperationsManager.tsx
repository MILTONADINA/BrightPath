/**
 * Bulk Operations Manager
 * Perform bulk operations on students, invoices, and promotions.
 *
 * Each tab collects the full payload its mutation hook requires
 * (see src/hooks/useBulkOperations.ts) via real pickers, then fires the
 * mutation on submit. No raw-ID free-text fields — every id is chosen from a
 * tenant-scoped list so the backend DTOs validate.
 */

import { useMemo, useState } from "react";
import SchoolIcon from "@mui/icons-material/School";
import ReceiptIcon from "@mui/icons-material/Receipt";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import CircularProgress from "@mui/material/CircularProgress";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormGroup from "@mui/material/FormGroup";
import Typography from "@mui/material/Typography";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useBulkEnrollStudents, useBulkGenerateInvoices, useBulkPromoteStudents } from "@/hooks/useBulkOperations";
import { useStudents } from "@/hooks/queries/useStudents";
import { useClasses, useGradeLevels } from "@/hooks/queries/useClasses";
import { useAcademicYears } from "@/hooks/useAcademicData/academic-years";
import { useTerms } from "@/hooks/useAcademicData/terms";
import { useFeeStructures } from "@/hooks/useFees/fee-structures";
import { useClassEnrollments } from "@/hooks/useEnrollments";
import { BulkPartialResultAlert } from "@/components/shared/BulkPartialResultAlert";

function toggle(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export default function BulkOperationsManager() {
  // Enroll tab
  const [enrollYear, setEnrollYear] = useState("");
  const [enrollClass, setEnrollClass] = useState("");
  const [enrollGrade, setEnrollGrade] = useState("");
  const [enrollStudentIds, setEnrollStudentIds] = useState<string[]>([]);
  // Invoice tab
  const [invoiceTerm, setInvoiceTerm] = useState("");
  const [invoiceDueDate, setInvoiceDueDate] = useState("");
  const [invoiceFeeIds, setInvoiceFeeIds] = useState<string[]>([]);
  const [invoiceStudentIds, setInvoiceStudentIds] = useState<string[]>([]);
  // Promote tab
  const [sourceClass, setSourceClass] = useState("");
  const [promoteEnrollmentIds, setPromoteEnrollmentIds] = useState<string[]>([]);
  const [newClass, setNewClass] = useState("");
  const [newGrade, setNewGrade] = useState("");
  const [newYear, setNewYear] = useState("");

  const bulkEnroll = useBulkEnrollStudents();
  const bulkInvoice = useBulkGenerateInvoices();
  const bulkPromote = useBulkPromoteStudents();

  const { data: students = [], error: studentsError, refetch: refetchStudents } = useStudents();
  const { data: classes = [], error: classesError, refetch: refetchClasses } = useClasses();
  const { data: gradeLevels = [], error: gradesError, refetch: refetchGrades } = useGradeLevels();
  const { data: academicYears = [], error: yearsError, refetch: refetchYears } = useAcademicYears();
  const { data: terms = [], error: termsError, refetch: refetchTerms } = useTerms();
  const { data: feeProfiles = [], error: feesError, refetch: refetchFees } = useFeeStructures();
  const { data: classEnrollments = [], error: enrollmentsError, refetch: refetchEnrollments } = useClassEnrollments(sourceClass);
  // Promotion acts on stored rows only; a membership id would not be found.
  const sourceEnrollments = classEnrollments.filter((e) => e.record_kind !== "membership");

  const isPending = bulkEnroll.isPending || bulkInvoice.isPending || bulkPromote.isPending;

  const studentLabel = (s: { first_name: string; last_name: string; admission_number?: string }) =>
    `${s.first_name} ${s.last_name}${s.admission_number ? ` (${s.admission_number})` : ""}`;

  const enrollDisabled =
    !enrollYear || !enrollClass || !enrollGrade || enrollStudentIds.length === 0 || bulkEnroll.isPending;
  const invoiceAcademicYearId = useMemo(
    () => terms.find((t) => t.id === invoiceTerm)?.academic_year_id ?? "",
    [terms, invoiceTerm],
  );
  const invoiceDisabled =
    !invoiceTerm || !invoiceAcademicYearId || !invoiceDueDate || invoiceFeeIds.length === 0 || invoiceStudentIds.length === 0 || bulkInvoice.isPending;
  const promoteDisabled =
    promoteEnrollmentIds.length === 0 || !newClass || !newGrade || !newYear || bulkPromote.isPending;

  const yearOptions = useMemo(() => academicYears.map((y) => ({ id: y.id, name: y.name })), [academicYears]);

  const readError = studentsError ?? classesError ?? gradesError ?? yearsError ?? termsError ?? feesError ?? enrollmentsError;
  // INV-TRUTH-001: selector/enrollment outages must not become empty pickers or "No ... found" workflow facts.
  if (readError) return <ErrorState error={readError} title="Bulk-operation data unavailable" retry={() => void Promise.all([refetchStudents(), refetchClasses(), refetchGrades(), refetchYears(), refetchTerms(), refetchFees(), ...(sourceClass ? [refetchEnrollments()] : [])])} />;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <PageHeader title="Bulk Operations Manager" description="Perform bulk operations on students, invoices, and promotions" />

      <Tabs defaultValue="enroll" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <TabsList>
          <TabsTrigger value="enroll">Enroll</TabsTrigger>
          <TabsTrigger value="invoice">Invoice</TabsTrigger>
          <TabsTrigger value="promote">Promote</TabsTrigger>
        </TabsList>

        <TabsContent value="enroll">
          <Card>
            <CardHeader><CardTitle>Bulk Enrollment</CardTitle><CardDescription>Enroll multiple students into a class</CardDescription></CardHeader>
            <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <Box sx={{ gridTemplateColumns: { md: "repeat(3, 1fr)" }, display: "grid", gap: 2 }}>
                <TextField select label="Academic Year" value={enrollYear} onChange={(e) => setEnrollYear(e.target.value)} fullWidth>
                  {yearOptions.map((y) => <MenuItem key={y.id} value={y.id}>{y.name}</MenuItem>)}
                </TextField>
                <TextField select label="Class" value={enrollClass} onChange={(e) => setEnrollClass(e.target.value)} fullWidth>
                  {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                </TextField>
                <TextField select label="Grade Level" value={enrollGrade} onChange={(e) => setEnrollGrade(e.target.value)} fullWidth>
                  {gradeLevels.map((g) => <MenuItem key={g.id} value={g.id}>{g.name}</MenuItem>)}
                </TextField>
              </Box>
              <Label>Students</Label>
              <FormGroup sx={{ maxHeight: 220, overflowY: "auto" }}>
                {students.map((s) => (
                  <FormControlLabel key={s.id} control={
                    <Checkbox checked={enrollStudentIds.includes(s.id)} onChange={() => setEnrollStudentIds((p) => toggle(p, s.id))} />
                  } label={studentLabel(s)} />
                ))}
                {students.length === 0 && <Typography variant="body2" color="text.secondary">No students found.</Typography>}
              </FormGroup>
              <Button
                disabled={enrollDisabled}
                aria-label="Perform bulk enrollment"
                onClick={() => bulkEnroll.mutate(
                  { studentIds: enrollStudentIds, classSectionId: enrollClass, gradeLevelId: enrollGrade, academicYearId: enrollYear },
                  { onSuccess: (result) => setEnrollStudentIds(result.outcomes.filter((row) => row.status === "failed").map((row) => row.requestedId)) },
                )}
              >
                {bulkEnroll.isPending ? <CircularProgress size={16} sx={{ mr: 1 }} /> : <SchoolIcon sx={{ mr: 1, height: 16, width: 16 }} />}
                Bulk Enroll
              </Button>
              <BulkPartialResultAlert outcomes={bulkEnroll.data?.outcomes} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="invoice">
          <Card>
            <CardHeader><CardTitle>Bulk Invoice Generation</CardTitle><CardDescription>Generate invoices for multiple students</CardDescription></CardHeader>
            <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <Box sx={{ gridTemplateColumns: { md: "repeat(2, 1fr)" }, display: "grid", gap: 2 }}>
                <TextField select label="Term" value={invoiceTerm} onChange={(e) => setInvoiceTerm(e.target.value)} fullWidth>
                  {terms.map((t) => <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>)}
                </TextField>
                <TextField type="date" label="Due Date" value={invoiceDueDate} onChange={(e) => setInvoiceDueDate(e.target.value)} InputLabelProps={{ shrink: true }} fullWidth />
              </Box>
              <Label>Fee Profiles</Label>
              <FormGroup sx={{ maxHeight: 160, overflowY: "auto" }}>
                {feeProfiles.map((f) => (
                  <FormControlLabel key={f.id} control={
                    <Checkbox checked={invoiceFeeIds.includes(f.id)} onChange={() => setInvoiceFeeIds((p) => toggle(p, f.id))} />
                  } label={f.name} />
                ))}
                {feeProfiles.length === 0 && <Typography variant="body2" color="text.secondary">No fee profiles found.</Typography>}
              </FormGroup>
              <Label>Students</Label>
              <FormGroup sx={{ maxHeight: 220, overflowY: "auto" }}>
                {students.map((s) => (
                  <FormControlLabel key={s.id} control={
                    <Checkbox checked={invoiceStudentIds.includes(s.id)} onChange={() => setInvoiceStudentIds((p) => toggle(p, s.id))} />
                  } label={studentLabel(s)} />
                ))}
                {students.length === 0 && <Typography variant="body2" color="text.secondary">No students found.</Typography>}
              </FormGroup>
              <Button
                disabled={invoiceDisabled}
                aria-label="Generate bulk invoices"
                onClick={() => bulkInvoice.mutate(
                  { studentIds: invoiceStudentIds, academicYearId: invoiceAcademicYearId, termId: invoiceTerm, feeStructureIds: invoiceFeeIds, dueDate: invoiceDueDate },
                  { onSuccess: (result) => setInvoiceStudentIds(result.outcomes.filter((row) => row.status === "failed").map((row) => row.requestedId)) },
                )}
              >
                {bulkInvoice.isPending ? <CircularProgress size={16} sx={{ mr: 1 }} /> : <ReceiptIcon sx={{ mr: 1, height: 16, width: 16 }} />}
                Generate Invoices
              </Button>
              <BulkPartialResultAlert outcomes={bulkInvoice.data?.outcomes} />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="promote">
          <Card>
            <CardHeader><CardTitle>Bulk Student Promotion</CardTitle><CardDescription>Promote enrolled students to a new class</CardDescription></CardHeader>
            <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <TextField select label="Source Class" value={sourceClass} onChange={(e) => { setSourceClass(e.target.value); setPromoteEnrollmentIds([]); }} fullWidth>
                {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
              </TextField>
              <Label>Students to Promote</Label>
              <FormGroup sx={{ maxHeight: 220, overflowY: "auto" }}>
                {sourceEnrollments.map((en) => (
                  <FormControlLabel key={en.id} control={
                    <Checkbox checked={promoteEnrollmentIds.includes(en.id)} onChange={() => setPromoteEnrollmentIds((p) => toggle(p, en.id))} />
                  } label={en.students?.profiles?.full_name
                    ? `${en.students.profiles.full_name}${en.students.admission_number ? ` (${en.students.admission_number})` : ""}`
                    : en.id} />
                ))}
                {sourceClass && sourceEnrollments.length === 0 && <Typography variant="body2" color="text.secondary">No active enrollments in this class.</Typography>}
                {!sourceClass && <Typography variant="body2" color="text.secondary">Select a source class first.</Typography>}
              </FormGroup>
              <Box sx={{ gridTemplateColumns: { md: "repeat(3, 1fr)" }, display: "grid", gap: 2 }}>
                <TextField select label="New Class" value={newClass} onChange={(e) => setNewClass(e.target.value)} fullWidth>
                  {classes.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                </TextField>
                <TextField select label="New Grade Level" value={newGrade} onChange={(e) => setNewGrade(e.target.value)} fullWidth>
                  {gradeLevels.map((g) => <MenuItem key={g.id} value={g.id}>{g.name}</MenuItem>)}
                </TextField>
                <TextField select label="New Academic Year" value={newYear} onChange={(e) => setNewYear(e.target.value)} fullWidth>
                  {yearOptions.map((y) => <MenuItem key={y.id} value={y.id}>{y.name}</MenuItem>)}
                </TextField>
              </Box>
              <Button
                disabled={promoteDisabled}
                aria-label="Promote students in bulk"
                onClick={() => bulkPromote.mutate(
                  { enrollmentIds: promoteEnrollmentIds, newClassSectionId: newClass, newGradeLevelId: newGrade, newAcademicYearId: newYear },
                  { onSuccess: (result) => setPromoteEnrollmentIds(result.outcomes.filter((row) => row.status === "failed").map((row) => row.requestedId)) },
                )}
              >
                {bulkPromote.isPending ? <CircularProgress size={16} sx={{ mr: 1 }} /> : <TrendingUpIcon sx={{ mr: 1, height: 16, width: 16 }} />}
                Promote Students
              </Button>
              <BulkPartialResultAlert outcomes={bulkPromote.data?.outcomes} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Typography variant="caption" color="text.secondary">{isPending ? "Processing bulk operation…" : "Ready"}</Typography>
    </Box>
  );
}
