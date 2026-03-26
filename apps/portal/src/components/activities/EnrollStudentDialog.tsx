/**
 * Enroll Student in Activity Dialog
 * Allows staff to enroll students in extra-curricular activities
 */

import { useState, useMemo } from 'react';
import CircularProgress from "@mui/material/CircularProgress";
import PeopleIcon from "@mui/icons-material/People";
import SearchIcon from "@mui/icons-material/Search";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import { useEnrollInActivity, useActivityParticipation } from '@/hooks/useActivities';
import { useStudents } from '@/hooks/useStudents';
import { toast } from 'sonner';
import { Box } from "@mui/material";

interface EnrollStudentDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    activityId: string;
    activityName: string;
}

export function EnrollStudentDialog({
    open,
    onOpenChange,
    activityId,
    activityName,
}: EnrollStudentDialogProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
    const [role, setRole] = useState('');
    const [notes, setNotes] = useState('');

    const enrollMutation = useEnrollInActivity();
    const { data: students, isLoading: studentsLoading } = useStudents();
    const { data: existingParticipation } = useActivityParticipation(activityId);

    // Get IDs of students already enrolled
    const enrolledStudentIds = useMemo(() => {
        return new Set(existingParticipation?.map((p) => p.student_id) || []);
    }, [existingParticipation]);

    // Filter students based on search and exclude already enrolled
    const filteredStudents = useMemo(() => {
        if (!students) return [];
        
        return students.filter((student) => {
            // Exclude already enrolled students
            if (enrolledStudentIds.has(student.id)) return false;
            
            // Search filter
            if (searchQuery) {
                const search = searchQuery.toLowerCase();
                const fullName = `${student.first_name || ''} ${student.last_name || ''}`.toLowerCase();
                const admNo = (student.admission_number || '').toLowerCase();
                return fullName.includes(search) || admNo.includes(search);
            }
            
            return true;
        });
    }, [students, searchQuery, enrolledStudentIds]);

    const handleToggleStudent = (studentId: string) => {
        setSelectedStudents((prev) =>
            prev.includes(studentId)
                ? prev.filter((id) => id !== studentId)
                : [...prev, studentId]
        );
    };

    const handleSelectAll = () => {
        if (selectedStudents.length === filteredStudents.length) {
            setSelectedStudents([]);
        } else {
            setSelectedStudents(filteredStudents.map((s) => s.id));
        }
    };

    const handleEnroll = async () => {
        if (selectedStudents.length === 0) {
            toast.error('Please select at least one student');
            return;
        }

        try {
            // Enroll each selected student
            await Promise.all(
                selectedStudents.map((studentId) =>
                    enrollMutation.mutateAsync({
                        activity_id: activityId,
                        student_id: studentId,
                        role: role || undefined,
                        notes: notes || undefined,
                    })
                )
            );

            toast.success(`Enrolled ${selectedStudents.length} student(s) in ${activityName}`);
            handleClose();
        } catch {
            // Error toast is handled by mutation
        }
    };

    const handleClose = () => {
        setSearchQuery('');
        setSelectedStudents([]);
        setRole('');
        setNotes('');
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent sx={{ maxWidth: { sm: 'lg' }, maxHeight: '90vh' }}>
                <DialogHeader>
                    <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <PeopleIcon sx={{ height: 20, width: 20 }} />
                        Enroll Students
                    </DialogTitle>
                    <DialogDescription>
                        Enroll students in <strong>{activityName}</strong>
                    </DialogDescription>
                </DialogHeader>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {/* Search */}
                    <Box sx={{ position: 'relative' }}>
                        <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
                        <Input
                            placeholder="Search by name or admission number..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            sx={{ pl: 4.5 }}
                        />
                    </Box>

                    {/* Student List */}
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Label>Select Students</Label>
                            {filteredStudents.length > 0 && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleSelectAll}
                                >
                                    {selectedStudents.length === filteredStudents.length
                                        ? 'Deselect All'
                                        : 'Select All'}
                                </Button>
                            )}
                        </Box>

                        <ScrollArea sx={{ height: '200px', border: 1, borderColor: 'divider', borderRadius: 1, p: 1 }}>
                            {studentsLoading ? (
                                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                                    <CircularProgress sx={{ height: 24, width: 24, animation: 'spin 1s linear infinite', color: 'text.secondary' }} />
                                </Box>
                            ) : filteredStudents.length === 0 ? (
                                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'text.secondary' }}>
                                    <PeopleIcon sx={{ height: 32, width: 32, mb: 1 }} />
                                    <Box component="p" sx={{ fontSize: '0.875rem' }}>
                                        {searchQuery
                                            ? 'No students found'
                                            : 'All students are already enrolled'}
                                    </Box>
                                </Box>
                            ) : (
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                    {filteredStudents.map((student) => (
                                        <Box
                                            key={student.id}
                                            sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1, borderRadius: 1, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
                                            onClick={() => handleToggleStudent(student.id)}
                                        >
                                            <Checkbox
                                                checked={selectedStudents.includes(student.id)}
                                                onCheckedChange={() => handleToggleStudent(student.id)}
                                            />
                                            <Box sx={{ flex: 1, minWidth: 0 }}>
                                                <Box component="p" sx={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {student.first_name} {student.last_name}
                                                </Box>
                                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                                    {student.admission_number}
                                                </Box>
                                            </Box>
                                        </Box>
                                    ))}
                                </Box>
                            )}
                        </ScrollArea>

                        {selectedStudents.length > 0 && (
                            <Badge variant="secondary">
                                {selectedStudents.length} student(s) selected
                            </Badge>
                        )}
                    </Box>

                    {/* Role (optional) */}
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="role">Role (Optional)</Label>
                        <Select value={role} onValueChange={setRole}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select a role" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="">No specific role</SelectItem>
                                <SelectItem value="member">Member</SelectItem>
                                <SelectItem value="leader">Leader</SelectItem>
                                <SelectItem value="captain">Captain</SelectItem>
                                <SelectItem value="vice_captain">Vice Captain</SelectItem>
                                <SelectItem value="secretary">Secretary</SelectItem>
                                <SelectItem value="treasurer">Treasurer</SelectItem>
                            </SelectContent>
                        </Select>
                    </Box>

                    {/* Notes (optional) */}
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="notes">Notes (Optional)</Label>
                        <Textarea
                            id="notes"
                            placeholder="Any additional notes about this enrollment..."
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            rows={2}
                        />
                    </Box>
                </Box>

                <DialogFooter>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleClose}
                        disabled={enrollMutation.isPending}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={handleEnroll}
                        disabled={enrollMutation.isPending || selectedStudents.length === 0}
                    >
                        {enrollMutation.isPending && (
                            <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
                        )}
                        Enroll {selectedStudents.length > 0 ? `(${selectedStudents.length})` : ''}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

