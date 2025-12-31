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
        } catch (error) {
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
            <DialogContent className="sm:max-w-lg max-h-[90vh]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <PeopleIcon className="h-5 w-5" />
                        Enroll Students
                    </DialogTitle>
                    <DialogDescription>
                        Enroll students in <strong>{activityName}</strong>
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    {/* Search */}
                    <div className="relative">
                        <SearchIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Search by name or admission number..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9"
                        />
                    </div>

                    {/* Student List */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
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
                        </div>

                        <ScrollArea className="h-[200px] border rounded-md p-2">
                            {studentsLoading ? (
                                <div className="flex items-center justify-center h-full">
                                    <CircularProgress className="h-6 w-6 animate-spin text-muted-foreground" />
                                </div>
                            ) : filteredStudents.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                                    <PeopleIcon className="h-8 w-8 mb-2" />
                                    <p className="text-sm">
                                        {searchQuery
                                            ? 'No students found'
                                            : 'All students are already enrolled'}
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-1">
                                    {filteredStudents.map((student) => (
                                        <div
                                            key={student.id}
                                            className="flex items-center gap-3 p-2 hover:bg-muted rounded-md cursor-pointer"
                                            onClick={() => handleToggleStudent(student.id)}
                                        >
                                            <Checkbox
                                                checked={selectedStudents.includes(student.id)}
                                                onCheckedChange={() => handleToggleStudent(student.id)}
                                            />
                                            <div className="flex-1 min-w-0">
                                                <p className="font-medium truncate">
                                                    {student.first_name} {student.last_name}
                                                </p>
                                                <p className="text-sm text-muted-foreground">
                                                    {student.admission_number}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </ScrollArea>

                        {selectedStudents.length > 0 && (
                            <Badge variant="secondary">
                                {selectedStudents.length} student(s) selected
                            </Badge>
                        )}
                    </div>

                    {/* Role (optional) */}
                    <div className="space-y-2">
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
                    </div>

                    {/* Notes (optional) */}
                    <div className="space-y-2">
                        <Label htmlFor="notes">Notes (Optional)</Label>
                        <Textarea
                            id="notes"
                            placeholder="Any additional notes about this enrollment..."
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            rows={2}
                        />
                    </div>
                </div>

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
                            <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                        )}
                        Enroll {selectedStudents.length > 0 ? `(${selectedStudents.length})` : ''}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

