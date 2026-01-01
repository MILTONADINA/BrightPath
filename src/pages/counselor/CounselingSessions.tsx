import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SearchIcon from "@mui/icons-material/Search";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useCounselingSessions, useCreateSession, useUpdateSessionStatus } from "@/hooks/useCounseling";
import { format } from "date-fns";
import { useStudents } from "@/hooks/useStudents";

type SessionType = 'academic' | 'behavioral' | 'career' | 'personal';

interface SessionWithStudent {
    id: string;
    date: string;
    type: string;
    status: string;
    student?: { first_name?: string; last_name?: string };
}

export default function CounselingSessions() {
    const { data: sessions = [] } = useCounselingSessions();
    const { mutate: createSession } = useCreateSession();
    const { mutate: updateStatus } = useUpdateSessionStatus();
    const { data: students } = useStudents();

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");

    const [newSession, setNewSession] = useState({
        studentId: "",
        date: "",
        time: "",
        type: "academic" as const,
        notes: ""
    });

    const handleCreate = () => {
        if (!newSession.studentId || !newSession.date || !newSession.time) return;

        createSession({
            student_id: newSession.studentId,
            counselor_id: null,
            date: new Date(`${newSession.date}T${newSession.time}`).toISOString(),
            type: newSession.type,
            notes: newSession.notes
        });
        setIsDialogOpen(false);
        setNewSession({
            studentId: "",
            date: "",
            time: "",
            type: "academic",
            notes: ""
        });
    };

    const getStudentName = (s: SessionWithStudent) => {
        if (!s.student) return "Unknown Student";
        return `${s.student.first_name} ${s.student.last_name}`;
    }

    const filteredSessions = sessions.filter(s => {
        const studentName = getStudentName(s).toLowerCase();
        return studentName.includes(searchTerm.toLowerCase()) ||
            s.type.includes(searchTerm.toLowerCase());
    });

    return (
        <div className="space-y-6">
            <PageHeader
                title="Counseling Sessions"
                description="Manage appointments and student consultations"
            />

            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>Session Schedule</CardTitle>
                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button>
                                <AddIcon className="h-4 w-4 mr-2" />
                                Schedule Session
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>New Counseling Session</DialogTitle>
                            </DialogHeader>
                            <div className="grid gap-4 py-4">
                                <div className="grid gap-2">
                                    <Label>Student</Label>
                                    <select
                                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                        onChange={(e) => setNewSession({ ...newSession, studentId: e.target.value })}
                                        value={newSession.studentId}
                                    >
                                        <option value="">Select Student</option>
                                        {students?.map(s => (
                                            <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="grid gap-2">
                                        <Label>Date</Label>
                                        <Input type="date" value={newSession.date} onChange={(e) => setNewSession({ ...newSession, date: e.target.value })} />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label>Time</Label>
                                        <Input type="time" value={newSession.time} onChange={(e) => setNewSession({ ...newSession, time: e.target.value })} />
                                    </div>
                                </div>
                                <div className="grid gap-2">
                                    <Label>Type</Label>
                                    <select
                                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                        onChange={(e) => setNewSession({ ...newSession, type: e.target.value as SessionType })}
                                        value={newSession.type}
                                    >
                                        <option value="academic">Academic Guidance</option>
                                        <option value="behavioral">Behavioral / Disciplinary</option>
                                        <option value="career">Career Counseling</option>
                                        <option value="personal">Personal / Welfare</option>
                                    </select>
                                </div>
                                <div className="grid gap-2">
                                    <Label>Notes</Label>
                                    <Input
                                        placeholder="Brief description"
                                        value={newSession.notes}
                                        onChange={(e) => setNewSession({ ...newSession, notes: e.target.value })}
                                    />
                                </div>
                                <Button onClick={handleCreate} className="w-full mt-2">Schedule</Button>
                            </div>
                        </DialogContent>
                    </Dialog>
                </CardHeader>
                <CardContent>
                    <div className="mb-4 relative">
                        <SearchIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search sessions..."
                            className="pl-10"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Date & Time</TableHead>
                                <TableHead>Student</TableHead>
                                <TableHead>Type</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredSessions.map(session => (
                                <TableRow key={session.id}>
                                    <TableCell>
                                        <div className="flex flex-col">
                                            <span className="font-medium">{format(new Date(session.date), "MMM d, yyyy")}</span>
                                            <span className="text-xs text-muted-foreground">{format(new Date(session.date), "h:mm a")}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell>{getStudentName(session)}</TableCell>
                                    <TableCell className="capitalize">{session.type}</TableCell>
                                    <TableCell>
                                        <Badge variant={session.status === "completed" ? "default" : session.status === "cancelled" ? "destructive" : "secondary"}>
                                            {session.status}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        {session.status === "scheduled" && (
                                            <div className="flex gap-2">
                                                <Button variant="ghost" size="icon" title="Complete" onClick={() => updateStatus({ id: session.id, status: "completed" })}>
                                                    <CheckCircleIcon className="h-4 w-4 text-success" />
                                                </Button>
                                                <Button variant="ghost" size="icon" title="Cancel" onClick={() => updateStatus({ id: session.id, status: "cancelled" })}>
                                                    <CancelIcon className="h-4 w-4 text-destructive" />
                                                </Button>
                                            </div>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                            {filteredSessions.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={5} className="text-center py-4 text-muted-foreground">
                                        No sessions found.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
