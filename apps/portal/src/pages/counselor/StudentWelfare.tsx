import { useState } from "react";
import SearchIcon from "@mui/icons-material/Search";
import SecurityIcon from "@mui/icons-material/Security";
import WarningIcon from "@mui/icons-material/Warning";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useWelfareRecords, useCreateWelfareRecord, useUpdateWelfareStatus } from "@/hooks/useCounseling";
import { useStudents } from "@/hooks/useStudents";
import { format } from "date-fns";
import Box from "@mui/material/Box";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import { ErrorState } from "@/components/shared/ErrorState";

type WelfareCategory = 'mental_health' | 'family' | 'financial' | 'social' | 'health' | 'other';
type WelfareSeverity = 'low' | 'medium' | 'high' | 'critical';

const WELFARE_CATEGORIES: WelfareCategory[] = [
    'mental_health', 'family', 'financial', 'social', 'health', 'other',
];
const WELFARE_SEVERITIES: WelfareSeverity[] = ['low', 'medium', 'high', 'critical'];
const isWelfareCategory = (value: string): value is WelfareCategory =>
    WELFARE_CATEGORIES.some((category) => category === value);
const isWelfareSeverity = (value: string): value is WelfareSeverity =>
    WELFARE_SEVERITIES.some((severity) => severity === value);

interface WelfareRecordWithStudent {
    id: string;
    category: string;
    severity: string;
    status: string;
    reported_at: string;
    student?: { first_name?: string; last_name?: string };
}

interface NewWelfareCase {
    studentId: string;
    category: WelfareCategory;
    severity: WelfareSeverity;
    description: string;
    reportedBy: string;
}

export default function StudentWelfare() {
    const { data: records = [], error: recordsError, refetch: refetchRecords } = useWelfareRecords();
    const { mutate: createRecord } = useCreateWelfareRecord();
    const { mutate: updateStatus } = useUpdateWelfareStatus();
    const { data: students, error: studentsError, refetch: refetchStudents } = useStudents();

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");

    const [newCase, setNewCase] = useState<NewWelfareCase>({
        studentId: "",
        category: "mental_health",
        severity: "low",
        description: "",
        reportedBy: ""
    });

    const handleCreate = () => {
        if (!newCase.studentId) return;

        createRecord({
            student_id: newCase.studentId,
            category: newCase.category,
            severity: newCase.severity,
            reported_by: newCase.reportedBy || "Counselor",
            description: newCase.description
        });
        setIsDialogOpen(false);
        setNewCase({
            studentId: "",
            category: "mental_health",
            severity: "low",
            description: "",
            reportedBy: ""
        });
    };

    const getStudentName = (r: WelfareRecordWithStudent) => {
        if (!r.student) return "Unknown Student";
        return `${r.student.first_name} ${r.student.last_name}`;
    };

    const getSeverityColor = (severity: string): 'destructive' | 'warning' | 'secondary' => {
        switch (severity) {
            case "critical": return "destructive";
            case "high": return "destructive";
            case "medium": return "warning";
            default: return "secondary";
        }
    };

    const filteredRecords = records.filter(r => {
        const studentName = getStudentName(r).toLowerCase();
        return studentName.includes(searchTerm.toLowerCase()) ||
            r.category.includes(searchTerm.toLowerCase());
    });

    // INV-TRUTH-001: welfare/student-directory outages must not become an
    // empty case table or an empty report-concern selector.
    const readError = recordsError ?? studentsError;
    if (readError) return <ErrorState error={readError} retry={() => { void Promise.all([refetchRecords(), refetchStudents()]); }} />;

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <PageHeader
                title="Student Welfare"
                description="Confidential case management and monitoring"
            />

            <Card>
                <CardHeader sx={{ display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                        <CardTitle>Case Files</CardTitle>
                        <CardDescription sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.5, fontSize: '0.75rem' }}>
                            <SecurityIcon sx={{ height: 12, width: 12 }} /> Confidential Access Only
                        </CardDescription>
                    </div>
                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button variant="destructive">
                                <WarningIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                Report Concern
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Report Welfare Concern</DialogTitle>
                            </DialogHeader>
                            <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
                                <Box sx={{ display: 'grid', gap: 1 }}>
                                    <Label>Student</Label>
                                    <TextField
                                        select
                                        size="small"
                                        onChange={(e) => setNewCase({ ...newCase, studentId: e.target.value })}
                                        value={newCase.studentId}
                                    >
                                        <MenuItem value="">Select Student</MenuItem>
                                        {students?.map(s => (
                                            <MenuItem key={s.id} value={s.id}>{s.first_name} {s.last_name}</MenuItem>
                                        ))}
                                    </TextField>
                                </Box>
                                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                                    <Box sx={{ display: 'grid', gap: 1 }}>
                                        <Label>Category</Label>
                                        <TextField
                                            select
                                            size="small"
                                            onChange={(e) => {
                                                if (isWelfareCategory(e.target.value)) {
                                                    setNewCase({ ...newCase, category: e.target.value });
                                                }
                                            }}
                                            value={newCase.category}
                                        >
                                            <MenuItem value="mental_health">Mental Health</MenuItem>
                                            <MenuItem value="family">Family / Home</MenuItem>
                                            <MenuItem value="financial">Financial Hardship</MenuItem>
                                            <MenuItem value="social">Social / Bullying</MenuItem>
                                            <MenuItem value="health">Health Issue</MenuItem>
                                            <MenuItem value="other">Other</MenuItem>
                                        </TextField>
                                    </Box>
                                    <Box sx={{ display: 'grid', gap: 1 }}>
                                        <Label>Severity</Label>
                                        <TextField
                                            select
                                            size="small"
                                            onChange={(e) => {
                                                if (isWelfareSeverity(e.target.value)) {
                                                    setNewCase({ ...newCase, severity: e.target.value });
                                                }
                                            }}
                                            value={newCase.severity}
                                        >
                                            <MenuItem value="low">Low (Monitor)</MenuItem>
                                            <MenuItem value="medium">Medium (Intervene)</MenuItem>
                                            <MenuItem value="high">High (Urgent)</MenuItem>
                                            <MenuItem value="critical">Critical (Immediate)</MenuItem>
                                        </TextField>
                                    </Box>
                                </Box>
                                <Box sx={{ display: 'grid', gap: 1 }}>
                                    <Label>Reported By</Label>
                                    <Input
                                        placeholder="Staff name (optional)"
                                        onChange={(e) => setNewCase({ ...newCase, reportedBy: e.target.value })}
                                        value={newCase.reportedBy}
                                    />
                                </Box>
                                <Box sx={{ display: 'grid', gap: 1 }}>
                                    <Label>Details</Label>
                                    <Textarea
                                        placeholder="Describe the situation..."
                                        onChange={(e) => setNewCase({ ...newCase, description: e.target.value })}
                                        value={newCase.description}
                                    />
                                </Box>
                                <Button onClick={handleCreate} variant="destructive" sx={{ width: '100%', mt: 1 }}>Submit Report</Button>
                            </Box>
                        </DialogContent>
                    </Dialog>
                </CardHeader>
                <CardContent>
                    <Box sx={{ mb: 2, position: 'relative' }}>
                        <SearchIcon sx={{ position: 'absolute', left: 12, top: 12, height: 16, width: 16, color: 'text.secondary' }} />
                        <Input
                            placeholder="Search cases..."
                            sx={{ pl: 5 }}
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </Box>

                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Reported</TableHead>
                                <TableHead>Student</TableHead>
                                <TableHead>Category</TableHead>
                                <TableHead>Severity</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredRecords.map(record => (
                                <TableRow key={record.id}>
                                    <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                        {format(new Date(record.reported_at), "MMM d, yyyy")}
                                    </TableCell>
                                    <TableCell sx={{ fontWeight: 500 }}>{getStudentName(record)}</TableCell>
                                    <TableCell sx={{ textTransform: 'capitalize' }}>{record.category.replace("_", " ")}</TableCell>
                                    <TableCell>
                                        <Badge variant={getSeverityColor(record.severity)}>
                                            {record.severity}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="outline">{record.status}</Badge>
                                    </TableCell>
                                    <TableCell>
                                        <Button variant="ghost" size="sm" onClick={() => updateStatus({ id: record.id, status: record.status === "resolved" ? "monitoring" : "resolved" })}>
                                            {record.status === "resolved" ? "Re-open" : "Resolve"}
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                            {filteredRecords.length === 0 && (
                                <TableRow>
                                    <TableCell colSpan={6} sx={{ textAlign: 'center', py: 2, color: 'text.secondary' }}>
                                        No welfare records found.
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
