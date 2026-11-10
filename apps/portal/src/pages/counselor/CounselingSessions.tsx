import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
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
import { formatDbDate } from "@/lib/db-calendar-date";
import { formatWallClockTime } from "@/lib/format-wall-clock-time";
import { useStudents } from "@/hooks/useStudents";
import Box from "@mui/material/Box";
import { ErrorState } from "@/components/shared/ErrorState";
import {  } from "@mui/material";

type SessionType = 'academic' | 'behavioral' | 'career' | 'personal';

interface SessionWithStudent {
    id: string;
    date: string;
    session_date: string;
    session_time?: string | null;
    // session_type is a nullable column (Prisma String?), so the API may return null.
    type: string | null;
    status: string;
    student?: { first_name?: string; last_name?: string };
}

export default function CounselingSessions() {
    const { data: sessions = [], error: sessionsError, refetch: refetchSessions } = useCounselingSessions();
    const { mutate: createSession } = useCreateSession();
    const { mutate: updateStatus } = useUpdateSessionStatus();
    const { data: students, error: studentsError, refetch: refetchStudents } = useStudents();

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [searchParams, setSearchParams] = useSearchParams();

    // Deep-link support: ?action=checkin (Counselor dashboard "Student Check-in"
    // quick action) opens the new-session dialog on mount, then clears the param.
    useEffect(() => {
        const action = searchParams.get("action");
        if (action === "checkin" || action === "new" || action === "create") {
            setIsDialogOpen(true);
            const next = new URLSearchParams(searchParams);
            next.delete("action");
            setSearchParams(next, { replace: true });
        }
    }, [searchParams, setSearchParams]);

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
            // INV-TIME-001/003: these persist as @db.Date + @db.Time. Sending a
            // viewer-parsed ISO instant let the browser zone shift both values.
            session_date: newSession.date,
            session_time: newSession.time,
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
            (s.type ?? "").toLowerCase().includes(searchTerm.toLowerCase());
    });

    // INV-TRUTH-001: session/student-directory outages must not become an
    // empty schedule or an empty student selector in the create form.
    const readError = sessionsError ?? studentsError;
    if (readError) return <ErrorState error={readError} retry={() => { void Promise.all([refetchSessions(), refetchStudents()]); }} />;

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <PageHeader
                title="Counseling Sessions"
                description="Manage appointments and student consultations"
            />

            <Card>
                <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <CardTitle>Session Schedule</CardTitle>
                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button>
                                <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                Schedule Session
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>New Counseling Session</DialogTitle>
                            </DialogHeader>
                            <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
                                <Box sx={{ display: 'grid', gap: 1 }}>
                                    <Label>Student</Label>
                                    <Box component="select"
                                        sx={{ display: 'flex', height: 40, width: '100%', borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'background.default', px: 1.5, py: 1, fontSize: '0.875rem' }}
                                        onChange={(e) => setNewSession({ ...newSession, studentId: e.target.value })}
                                        value={newSession.studentId}
                                    >
                                        <option value="">Select Student</option>
                                        {students?.map(s => (
                                            <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                                        ))}
                                    </Box>
                                </Box>
                                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                                    <Box sx={{ display: 'grid', gap: 1 }}>
                                        <Label>Date</Label>
                                        <Input type="date" value={newSession.date} onChange={(e) => setNewSession({ ...newSession, date: e.target.value })} />
                                    </Box>
                                    <Box sx={{ display: 'grid', gap: 1 }}>
                                        <Label>Time</Label>
                                        <Input type="time" value={newSession.time} onChange={(e) => setNewSession({ ...newSession, time: e.target.value })} />
                                    </Box>
                                </Box>
                                <Box sx={{ display: 'grid', gap: 1 }}>
                                    <Label>Type</Label>
                                    <Box component="select"
                                        sx={{ display: 'flex', height: 40, width: '100%', borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'background.default', px: 1.5, py: 1, fontSize: '0.875rem' }}
                                        onChange={(e) => setNewSession({ ...newSession, type: e.target.value as SessionType })}
                                        value={newSession.type}
                                    >
                                        <option value="academic">Academic Guidance</option>
                                        <option value="behavioral">Behavioral / Disciplinary</option>
                                        <option value="career">Career Counseling</option>
                                        <option value="personal">Personal / Welfare</option>
                                    </Box>
                                </Box>
                                <Box sx={{ display: 'grid', gap: 1 }}>
                                    <Label>Notes</Label>
                                    <Input
                                        placeholder="Brief description"
                                        value={newSession.notes}
                                        onChange={(e) => setNewSession({ ...newSession, notes: e.target.value })}
                                    />
                                </Box>
                                <Button onClick={handleCreate} sx={{ width: '100%', mt: 1 }}>Schedule</Button>
                            </Box>
                        </DialogContent>
                    </Dialog>
                </CardHeader>
                <CardContent>
                    <Box sx={{ mb: 2, position: 'relative' }}>
                        <SearchIcon sx={{ position: 'absolute', left: 12, top: 12, height: 16, width: 16, color: 'text.secondary' }} />
                        <Input
                            placeholder="Search sessions..."
                            sx={{ pl: 5 }}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </Box>

                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Date &amp; Time</TableHead>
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
                                        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                                            <Box component="span" sx={{ fontWeight: 500 }}>{formatDbDate(session.session_date, "MMM d, yyyy")}</Box>
                                            <Box component="span" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{formatWallClockTime(session.session_time)}</Box>
                                        </Box>
                                    </TableCell>
                                    <TableCell>{getStudentName(session)}</TableCell>
                                    <TableCell sx={{ textTransform: 'capitalize' }}>{session.type}</TableCell>
                                    <TableCell>
                                        <Badge variant={session.status === "completed" ? "default" : session.status === "cancelled" ? "destructive" : "secondary"}>
                                            {session.status}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        {session.status === "scheduled" && (
                                            <Box sx={{ display: 'flex', gap: 1 }}>
                                                <Button variant="ghost" size="icon" title="Complete" onClick={() => updateStatus({ id: session.id, status: "completed" })}>
                                                    <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                                                </Button>
                                                <Button variant="ghost" size="icon" title="Cancel" onClick={() => updateStatus({ id: session.id, status: "cancelled" })}>
                                                    <CancelIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                                                </Button>
                                            </Box>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))}
                            {filteredSessions.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={5} sx={{ textAlign: 'center', py: 2, color: 'text.secondary' }}>
                                        No sessions found.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </Box>
    );
}
