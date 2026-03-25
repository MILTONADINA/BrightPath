import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Box from "@mui/material/Box";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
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
import { useCreateGrade, type CreateGradeInput } from '@/hooks/useGrades';

const gradeSchema = z.object({
    student_id: z.string().uuid('Invalid student ID'),
    subject_id: z.string().uuid('Invalid subject ID'),
    class_id: z.string().uuid().optional(),
    term_id: z.string().uuid().optional(),
    assessment_type: z.enum(['homework', 'quiz', 'test', 'exam', 'project', 'participation', 'midterm', 'final']),
    assessment_name: z.string().min(1, 'Assessment name is required'),
    score: z.number().min(0, 'Score must be positive'),
    max_score: z.number().min(1, 'Max score must be at least 1').default(100),
    weight: z.number().min(0).max(100).default(1),
    grade_letter: z.string().optional(),
    remarks: z.string().optional(),
    date_assessed: z.string().optional(),
}).refine((data) => data.score <= data.max_score, {
    message: 'Score cannot exceed the maximum score',
    path: ['score'],
});

type GradeFormData = z.infer<typeof gradeSchema>;

interface AddGradeDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    studentId?: string;
    subjectId?: string;
    classId?: string;
    termId?: string;
}

export function AddGradeDialog({
    open,
    onOpenChange,
    studentId,
    subjectId,
    classId,
    termId,
}: AddGradeDialogProps) {
    const createGrade = useCreateGrade();

    const form = useForm<GradeFormData>({
        resolver: zodResolver(gradeSchema),
        defaultValues: {
            student_id: studentId || '',
            subject_id: subjectId || '',
            class_id: classId,
            term_id: termId,
            max_score: 100,
            weight: 1,
        },
    });

    const onSubmit = async (data: GradeFormData) => {
        try {
            await createGrade.mutateAsync(data as CreateGradeInput);
            onOpenChange(false);
            form.reset();
        } catch (_error) {
            // Error handled in hook
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent sx={{ maxWidth: 'md' }}>
                <DialogHeader>
                    <DialogTitle>Add Grade</DialogTitle>
                </DialogHeader>

                <Box component="form" onSubmit={form.handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="assessment_type">Assessment Type *</Label>
                        <Select
                            value={form.watch('assessment_type')}
                            onValueChange={(value) => form.setValue('assessment_type', value as 'homework' | 'quiz' | 'test' | 'exam' | 'project' | 'participation' | 'midterm' | 'final')}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Select type" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="homework">Homework</SelectItem>
                                <SelectItem value="quiz">Quiz</SelectItem>
                                <SelectItem value="test">Test</SelectItem>
                                <SelectItem value="exam">Exam</SelectItem>
                                <SelectItem value="project">Project</SelectItem>
                                <SelectItem value="participation">Participation</SelectItem>
                                <SelectItem value="midterm">Midterm</SelectItem>
                                <SelectItem value="final">Final</SelectItem>
                            </SelectContent>
                        </Select>
                        {form.formState.errors.assessment_type && (
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{form.formState.errors.assessment_type.message}</Box>
                        )}
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="assessment_name">Assessment Name *</Label>
                        <Input
                            id="assessment_name"
                            {...form.register('assessment_name')}
                            placeholder="e.g., Midterm Exam, Quiz 1"
                        />
                        {form.formState.errors.assessment_name && (
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{form.formState.errors.assessment_name.message}</Box>
                        )}
                    </Box>

                    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="score">Score *</Label>
                            <Input
                                id="score"
                                type="number"
                                step="0.01"
                                {...form.register('score', { valueAsNumber: true })}
                                placeholder="85"
                            />
                            {form.formState.errors.score && (
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{form.formState.errors.score.message}</Box>
                            )}
                        </Box>

                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="max_score">Max Score</Label>
                            <Input
                                id="max_score"
                                type="number"
                                {...form.register('max_score', { valueAsNumber: true })}
                                placeholder="100"
                            />
                        </Box>
                    </Box>

                    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="weight">Weight (%)</Label>
                            <Input
                                id="weight"
                                type="number"
                                step="0.1"
                                {...form.register('weight', { valueAsNumber: true })}
                                placeholder="1.0"
                            />
                        </Box>

                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="grade_letter">Letter Grade</Label>
                            <Input
                                id="grade_letter"
                                {...form.register('grade_letter')}
                                placeholder="A"
                                maxLength={2}
                            />
                        </Box>
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="date_assessed">Date Assessed</Label>
                        <Input
                            id="date_assessed"
                            type="date"
                            {...form.register('date_assessed')}
                        />
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="remarks">Remarks</Label>
                        <Textarea
                            id="remarks"
                            {...form.register('remarks')}
                            placeholder="Optional comments..."
                            rows={3}
                        />
                    </Box>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={createGrade.isPending}>
                            {createGrade.isPending ? 'Adding...' : 'Add Grade'}
                        </Button>
                    </DialogFooter>
                </Box>
            </DialogContent>
        </Dialog>
    );
}
