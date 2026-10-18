/**
 * Enroll Student in Activity Dialog
 * Allows staff to enroll students in extra-curricular activities
 */

import { useState, useMemo } from 'react';
import { onActivate } from "@/lib/a11y/activate";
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
import { useEnrollInActivity, useCompleteActivityParticipation } from '@/hooks/useActivities';
import { useStudents } from '@/hooks/useStudents';
import { useAcademicYears } from '@/hooks/useAcademicData';
import { ErrorState } from '@/components/shared/ErrorState';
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

    const enrollMutation = useEnrollInActivity();
    const studentsQuery = useStudents();
    const { data: students, isLoading: studentsLoading } = studentsQuery;
    const participationQuery = useCompleteActivityParticipation(activityId);
    const academicYearsQuery = useAcademicYears();
    const { data: existingParticipation } = participationQuery;
    const { data: academicYears } = academicYearsQuery;
    const currentAcademicYearId = academicYears?.find((year) => year.is_current)?.id;

    // Only an active row in the current year blocks enrollment. The backend's
    // activity/student/year transaction revives inactive rows and creates a new
    // row for a new academic year, so historical participation stays eligible.
    const enrolledStudentIds = useMemo(() => {
        if (!currentAcademicYearId) return new Set<string>();
        return new Set(
            existingParticipation
                ?.filter((p) =>
                    p.status === 'active' &&
                    (p as typeof p & { academic_year_id?: string }).academic_year_id === currentAcademicYearId
                )
                .map((p) => p.student_id) || []
        );
    }, [currentAcademicYearId, existingParticipation]);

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
                        activityId,
                        studentId,
                        role: role || undefined,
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
        onOpenChange(false);
    };

    return (
        <Dialog open={open} onOpenChange={handleClose}>
            <DialogContent maxWidth="sm">
                <Box sx={{ maxHeight: '90vh', overflowY: 'auto' }}>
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
                                {studentsLoading || participationQuery.isLoading || academicYearsQuery.isLoading ? (
                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                                        <CircularProgress size={24} sx={{ color: 'text.secondary' }} />
                                    </Box>
                                ) : studentsQuery.error || participationQuery.error || academicYearsQuery.error || !currentAcademicYearId ? (
                                    <ErrorState
                                        error={studentsQuery.error || participationQuery.error || academicYearsQuery.error}
                                        title="Enrollment eligibility unavailable"
                                        message={!studentsQuery.error && !participationQuery.error && !academicYearsQuery.error && !currentAcademicYearId
                                            ? "No current academic year is configured."
                                            : undefined}
                                        retry={() => void Promise.all([
                                            studentsQuery.refetch(),
                                            participationQuery.refetch(),
                                            academicYearsQuery.refetch(),
                                        ])}
                                    />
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
                                                onClick={() => handleToggleStudent(student.id)} role="button" tabIndex={0} onKeyDown={onActivate(() => { handleToggleStudent(student.id) })}>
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
                            disabled={enrollMutation.isPending || selectedStudents.length === 0 || !currentAcademicYearId}
                        >
                            {enrollMutation.isPending && (
                                <CircularProgress size={16} sx={{ mr: 1 }} />
                            )}
                            Enroll {selectedStudents.length > 0 ? `(${selectedStudents.length})` : ''}
                        </Button>
                    </DialogFooter>
                </Box>
            </DialogContent>
        </Dialog>
    );
}
