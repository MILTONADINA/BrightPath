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

type WelfareCategory = 'mental_health' | 'family' | 'financial' | 'social' | 'health' | 'other';
type WelfareSeverity = 'low' | 'medium' | 'high' | 'critical';

interface WelfareRecordWithStudent {
    id: string;
    category: string;
    severity: string;
    status: string;
    reported_at: string;
    student?: { first_name?: string; last_name?: string };
}

export default function StudentWelfare() {
    const { data: records = [] } = useWelfareRecords();
    const { mutate: createRecord } = useCreateWelfareRecord();
    const { mutate: updateStatus } = useUpdateWelfareStatus();
    const { data: students } = useStudents();

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");

    const [newCase, setNewCase] = useState({
        studentId: "",
        category: "mental_health" as const,
        severity: "low" as const,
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

    const getSeverityColor = (severity: string) => {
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

    return (
        <div className="space-y-6">
            <PageHeader
                title="Student Welfare"
                description="Confidential case management and monitoring"
            />

            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle>Case Files</CardTitle>
                        <CardDescription className="flex items-center gap-1 mt-1 text-xs">
                            <SecurityIcon className="h-3 w-3" /> Confidential Access Only
                        </CardDescription>
                    </div>
                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                        <DialogTrigger asChild>
                            <Button variant="destructive">
                                <WarningIcon className="h-4 w-4 mr-2" />
                                Report Concern
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Report Welfare Concern</DialogTitle>
                            </DialogHeader>
                            <div className="grid gap-4 py-4">
                                <div className="grid gap-2">
                                    <Label>Student</Label>
                                    <select
                                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                        onChange={(e) => setNewCase({ ...newCase, studentId: e.target.value })}
                                        value={newCase.studentId}
                                    >
                                        <option value="">Select Student</option>
                                        {students?.map(s => (
                                            <option key={s.id} value={s.id}>{s.first_name} {s.last_name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="grid gap-2">
                                        <Label>Category</Label>
                                        <select
                                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                            onChange={(e) => setNewCase({ ...newCase, category: e.target.value as WelfareCategory })}
                                            value={newCase.category}
                                        >
                                            <option value="mental_health">Mental Health</option>
                                            <option value="family">Family / Home</option>
                                            <option value="financial">Financial Hardship</option>
                                            <option value="social">Social / Bullying</option>
                                            <option value="health">Health Issue</option>
                                            <option value="other">Other</option>
                                        </select>
                                    </div>
                                    <div className="grid gap-2">
                                        <Label>Severity</Label>
                                        <select
                                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                            onChange={(e) => setNewCase({ ...newCase, severity: e.target.value as WelfareSeverity })}
                                            value={newCase.severity}
                                        >
                                            <option value="low">Low (Monitor)</option>
                                            <option value="medium">Medium (Intervene)</option>
                                            <option value="high">High (Urgent)</option>
                                            <option value="critical">Critical (Immediate)</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="grid gap-2">
                                    <Label>Reported By</Label>
                                    <Input
                                        placeholder="Staff name (optional)"
                                        onChange={(e) => setNewCase({ ...newCase, reportedBy: e.target.value })}
                                        value={newCase.reportedBy}
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label>Details</Label>
                                    <Textarea
                                        placeholder="Describe the situation..."
                                        onChange={(e) => setNewCase({ ...newCase, description: e.target.value })}
                                        value={newCase.description}
                                    />
                                </div>
                                <Button onClick={handleCreate} variant="destructive" className="w-full mt-2">Submit Report</Button>
                            </div>
                        </DialogContent>
                    </Dialog>
                </CardHeader>
                <CardContent>
                    <div className="mb-4 relative">
                        <SearchIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search cases..."
                            className="pl-10"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>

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
                                    <TableCell className="text-sm text-muted-foreground">
                                        {format(new Date(record.reported_at), "MMM d, yyyy")}
                                    </TableCell>
                                    <TableCell className="font-medium">{getStudentName(record)}</TableCell>
                                    <TableCell className="capitalize">{record.category.replace("_", " ")}</TableCell>
                                    <TableCell>
                                        <Badge variant={getSeverityColor(record.severity) as 'default' | 'destructive' | 'secondary' | 'outline'}>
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
                                    <TableCell colSpan={6} className="text-center py-4 text-muted-foreground">
                                        No welfare records found.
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
