import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useStudents } from "@/hooks/useStudents";
import { useClinicVisits, useCreateClinicVisit, CreateClinicVisitInput } from "@/hooks/useClinicVisits";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantToday } from "@/lib/date/tenant-day";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorState } from "@/components/shared/ErrorState";
import Box from "@mui/material/Box";
import { formatDbDate } from "@/lib/db-calendar-date";
import {  } from "@mui/material";

type VisitStatus = 'observation' | 'discharged' | 'admitted' | 'referred';

export default function ClinicVisits() {
    const [searchTerm, setSearchTerm] = useState("");
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    // Hooks
    const { data: students, isLoading: studentsLoading, error: studentsError, refetch: refetchStudents } = useStudents();
    const {
        data: visits,
        isLoading: visitsLoading,
        error: visitsError,
        refetch: refetchVisits,
    } = useClinicVisits();
    const createMutation = useCreateClinicVisit();
    const { locale } = useTenantConfig();

    const [newVisit, setNewVisit] = useState<Partial<CreateClinicVisitInput>>({
        status: "observation"
    });

    const handleAddVisit = () => {
        if (!newVisit.student_id || !newVisit.complaint) return;

        // Resolve one instant through one tenant zone for BOTH @db.Date and
        // @db.Time. The old UTC day + device wall-clock pair could describe two
        // different school days and misfile a night visit (INV-TIME-001,
        // INV-TIME-003).
        const now = new Date();
        const visitDate = tenantToday(locale.timezone, now);
        const visitTime = new Intl.DateTimeFormat('en-GB', {
            timeZone: locale.timezone,
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
        }).format(now);

        createMutation.mutate({
            student_id: newVisit.student_id,
            complaint: newVisit.complaint,
            treatment: newVisit.treatment,
            status: newVisit.status || "observation",
            visit_date: visitDate,
            visit_time: visitTime,
            notes: newVisit.notes
        }, {
            onSuccess: () => {
                setIsDialogOpen(false);
                setNewVisit({ status: "observation" });
            }
        });
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case "discharged": return "default"; // or success
            case "admitted": return "destructive";
            case "observation": return "secondary"; // or warning
            default: return "outline";
        }
    };

    const filteredVisits = visits?.filter(visit => {
        const student = students?.find(s => s.id === visit.student_id);
        const searchLower = searchTerm.toLowerCase();
        // Student objects are flat ({first_name,last_name,...}) — no joined `profiles`.
        const studentName = `${student?.first_name ?? ''} ${student?.last_name ?? ''}`.trim() || "Unknown";

        return (
            studentName.toLowerCase().includes(searchLower) ||
            (visit.complaint ?? "").toLowerCase().includes(searchLower)
        );
    });

    if (visitsLoading || studentsLoading) return <LoadingSpinner />;

    // INV-TRUTH-001: a failed visits OR student-directory read must not fall
    // through to an empty log or a genuinely empty patient selector. A failed
    // visits query used to fall straight through to the table, which
    // rendered column headers over an empty body — on a clinical log that reads
    // as "no student has been seen today", not "we could not check". Same
    // omission the sibling MedicalRecords page carried.
    const readError = visitsError ?? studentsError;
    if (readError) {
        return (
            <ErrorState
                error={readError}
                title="Failed to load clinic visits"
                message="The visit log could not be loaded. Do not treat this as an empty log."
                retry={() => { void Promise.all([refetchVisits(), refetchStudents()]); }}
            />
        );
    }

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <PageHeader
                title="Clinic Visits Log"
                description="Track student visits and treatments over time"
            />

            <Card>
                <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <CardTitle>Visit History</CardTitle>
                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button>
                                <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                Log New Visit
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Log Clinic Visit</DialogTitle>
                            </DialogHeader>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                    <Label>Student</Label>
                                    <Box component="select"
                                        sx={{ display: 'flex', height: 40, width: '100%', borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'background.default', px: 1.5, py: 1, fontSize: '0.875rem' }}
                                        onChange={(e) => setNewVisit({ ...newVisit, student_id: e.target.value })}
                                    >
                                        <option value="">Select Student</option>
                                        {students?.map(s => (
                                            <option key={s.id} value={s.id}>
                                                {`${s.first_name ?? ''} ${s.last_name ?? ''}`.trim()} ({s.admission_number})
                                            </option>
                                        ))}
                                    </Box>
                                </Box>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                    <Label>Reason for Visit</Label>
                                    <Input
                                        placeholder="Symptoms or complaint"
                                        onChange={(e) => setNewVisit({ ...newVisit, complaint: e.target.value })}
                                    />
                                </Box>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                    <Label>Treatment Given</Label>
                                    <Textarea
                                        placeholder="Medication, procedures, etc."
                                        onChange={(e) => setNewVisit({ ...newVisit, treatment: e.target.value })}
                                    />
                                </Box>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                    <Label>Status</Label>
                                    <Box component="select"
                                        sx={{ display: 'flex', height: 40, width: '100%', borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'background.default', px: 1.5, py: 1, fontSize: '0.875rem' }}
                                        onChange={(e) => setNewVisit({ ...newVisit, status: e.target.value as VisitStatus })}
                                        defaultValue="observation"
                                    >
                                        <option value="observation">Under Observation</option>
                                        <option value="discharged">Discharged to Class</option>
                                        <option value="admitted">Admitted/Sent Home</option>
                                        <option value="referred">Referred to Hospital</option>
                                    </Box>
                                </Box>
                                <Button onClick={handleAddVisit} sx={{ width: '100%' }} disabled={createMutation.isPending}>
                                    {createMutation.isPending ? "Logging..." : "Log Visit"}
                                </Button>
                            </Box>
                        </DialogContent>
                    </Dialog>
                </CardHeader>
                <CardContent>
                    <Box sx={{ mb: 2, position: 'relative' }}>
                        <SearchIcon sx={{ position: 'absolute', left: 12, top: 12, height: 16, width: 16, color: 'text.secondary' }} />
                        <Input
                            placeholder="Search visits..."
                            sx={{ pl: 5 }}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </Box>

                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>Time</TableHead>
                                <TableHead>Student</TableHead>
                                <TableHead>Complaint</TableHead>
                                <TableHead>Treatment</TableHead>
                                <TableHead>Status</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {/* `visits` is undefined while the query is
                                disabled (no tenant context yet), and
                                `undefined?.length === 0` is FALSE — so the row
                                below was skipped and `undefined?.map()`
                                rendered nothing at all. */}
                            {(filteredVisits?.length ?? 0) === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No visits recorded</TableCell>
                                </TableRow>
                            ) : (
                                filteredVisits?.map(visit => {
                                    const student = students?.find(s => s.id === visit.student_id);
                                    return (
                                        <TableRow key={visit.id}>
                                            <TableCell>{formatDbDate(visit.visit_date, "MMM d, yyyy")}</TableCell>
                                            <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                    <AccessTimeIcon sx={{ height: 12, width: 12 }} />
                                                    {visit.visit_time?.slice(0, 5) || '-'}
                                                </Box>
                                            </TableCell>
                                            <TableCell sx={{ fontWeight: 500 }}>
                                                {student ? `${student.first_name ?? ''} ${student.last_name ?? ''}`.trim() : "Unknown Student"}
                                            </TableCell>
                                            <TableCell>{visit.complaint}</TableCell>
                                            <TableCell sx={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={visit.treatment}>
                                                {visit.treatment || '-'}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant={getStatusColor(visit.status) as 'default' | 'destructive' | 'secondary' | 'outline'}>
                                                    {visit.status}
                                                </Badge>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </Box>
    );
}
