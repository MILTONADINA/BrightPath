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
        if (!newVisit.student_id || !newVisit.reason) return;

        createMutation.mutate({
            student_id: newVisit.student_id,
            reason: newVisit.reason,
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
            visit.reason.toLowerCase().includes(searchLower)
        );
    });

    if (visitsLoading || studentsLoading) return <LoadingSpinner />;

    return (
        <div className="space-y-6">
            <PageHeader
                title="Clinic Visits Log"
                description="Track daily student visits and treatments"
            />

            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>Daily Log</CardTitle>
                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button>
                                <AddIcon className="h-4 w-4 mr-2" />
                                Log New Visit
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Log Clinic Visit</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4 py-4">
                                <div className="space-y-2">
                                    <Label>Student</Label>
                                    <select
                                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                        onChange={(e) => setNewVisit({ ...newVisit, student_id: e.target.value })}
                                    >
                                        <option value="">Select Student</option>
                                        {students?.map(s => (
                                            <option key={s.id} value={s.id}>
                                                {s.profiles?.full_name} ({s.admission_number})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="space-y-2">
                                    <Label>Reason for Visit</Label>
                                    <Input
                                        placeholder="Symptoms or complaint"
                                        onChange={(e) => setNewVisit({ ...newVisit, reason: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Treatment Given</Label>
                                    <Textarea
                                        placeholder="Medication, procedures, etc."
                                        onChange={(e) => setNewVisit({ ...newVisit, treatment: e.target.value })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Status</Label>
                                    <select
                                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                        onChange={(e) => setNewVisit({ ...newVisit, status: e.target.value as VisitStatus })}
                                        defaultValue="observation"
                                    >
                                        <option value="observation">Under Observation</option>
                                        <option value="discharged">Discharged to Class</option>
                                        <option value="admitted">Admitted/Sent Home</option>
                                        <option value="referred">Referred to Hospital</option>
                                    </select>
                                </div>
                                <Button onClick={handleAddVisit} className="w-full" disabled={createMutation.isPending}>
                                    {createMutation.isPending ? "Logging..." : "Log Visit"}
                                </Button>
                            </div>
                        </DialogContent>
                    </Dialog>
                </CardHeader>
                <CardContent>
                    <div className="mb-4 relative">
                        <SearchIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search visits..."
                            className="pl-10"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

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
                                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No visits recorded</TableCell>
                                </TableRow>
                            ) : (
                                filteredVisits?.map(visit => {
                                    const student = students?.find(s => s.id === visit.student_id);
                                    return (
                                        <TableRow key={visit.id}>
                                            <TableCell className="font-mono text-sm">
                                                <div className="flex items-center gap-1">
                                                    <AccessTimeIcon className="h-3 w-3" />
                                                    {visit.visit_time?.slice(0, 5) || '-'}
                                                </div>
                                            </TableCell>
                                            <TableCell className="font-medium">
                                                {student ? student.profiles?.full_name : "Unknown Student"}
                                            </TableCell>
                                            <TableCell>{visit.reason}</TableCell>
                                            <TableCell className="max-w-[200px] truncate" title={visit.treatment}>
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
        </div>
    );
}
