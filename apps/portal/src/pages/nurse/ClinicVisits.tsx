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
import { format } from "date-fns";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import Box from "@mui/material/Box";

type VisitStatus = 'observation' | 'discharged' | 'admitted' | 'referred';

export default function ClinicVisits() {
    const [searchTerm, setSearchTerm] = useState("");
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    // Hooks
    const { data: students, isLoading: studentsLoading } = useStudents();
    const { data: visits, isLoading: visitsLoading } = useClinicVisits();
    const createMutation = useCreateClinicVisit();

    const [newVisit, setNewVisit] = useState<Partial<CreateClinicVisitInput>>({
        status: "observation"
    });

    const handleAddVisit = () => {
        if (!newVisit.student_id || !newVisit.complaint) return;

        createMutation.mutate({
            student_id: newVisit.student_id,
            complaint: newVisit.complaint,
            treatment: newVisit.treatment,
            status: newVisit.status || "observation",
            visit_date: new Date().toISOString().split('T')[0],
            visit_time: format(new Date(), "HH:mm"),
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
        // Since we don't have joined profiles easily on the visits object yet (types issue in hook), relies on students hook mapping
        // In useClinicVisits we tried to join, but here we can robustly look up from students list
        const studentName = student?.profiles?.full_name || "Unknown";

        return (
            studentName.toLowerCase().includes(searchLower) ||
            (visit.complaint ?? "").toLowerCase().includes(searchLower)
        );
    });

    if (visitsLoading || studentsLoading) return <LoadingSpinner />;

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <PageHeader
                title="Clinic Visits Log"
                description="Track daily student visits and treatments"
            />

            <Card>
                <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <CardTitle>Daily Log</CardTitle>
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
                                    <select
                                        sx={{ display: 'flex', height: 40, width: '100%', borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'background.default', px: 1.5, py: 1, fontSize: '0.875rem' }}
                                        onChange={(e) => setNewVisit({ ...newVisit, student_id: e.target.value })}
                                    >
                                        <option value="">Select Student</option>
                                        {students?.map(s => (
                                            <option key={s.id} value={s.id}>
                                                {s.profiles?.full_name} ({s.admission_number})
                                            </option>
                                        ))}
                                    </select>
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
                                    <select
                                        sx={{ display: 'flex', height: 40, width: '100%', borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'background.default', px: 1.5, py: 1, fontSize: '0.875rem' }}
                                        onChange={(e) => setNewVisit({ ...newVisit, status: e.target.value as VisitStatus })}
                                        defaultValue="observation"
                                    >
                                        <option value="observation">Under Observation</option>
                                        <option value="discharged">Discharged to Class</option>
                                        <option value="admitted">Admitted/Sent Home</option>
                                        <option value="referred">Referred to Hospital</option>
                                    </select>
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
                                <TableHead>Time</TableHead>
                                <TableHead>Student</TableHead>
                                <TableHead>Complaint</TableHead>
                                <TableHead>Treatment</TableHead>
                                <TableHead>Status</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredVisits?.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No visits recorded</TableCell>
                                </TableRow>
                            ) : (
                                filteredVisits?.map(visit => {
                                    const student = students?.find(s => s.id === visit.student_id);
                                    return (
                                        <TableRow key={visit.id}>
                                            <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                                    <AccessTimeIcon sx={{ height: 12, width: 12 }} />
                                                    {visit.visit_time?.slice(0, 5) || '-'}
                                                </Box>
                                            </TableCell>
                                            <TableCell sx={{ fontWeight: 500 }}>
                                                {student ? student.profiles?.full_name : "Unknown Student"}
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
