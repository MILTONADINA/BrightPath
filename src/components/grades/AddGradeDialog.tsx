import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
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
        } catch (error) {
            // Error handled in hook
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>Add Grade</DialogTitle>
                </DialogHeader>

                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    <div className="space-y-2">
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
                            <p className="text-sm text-red-600">{form.formState.errors.assessment_type.message}</p>
                        )}
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="assessment_name">Assessment Name *</Label>
                        <Input
                            id="assessment_name"
                            {...form.register('assessment_name')}
                            placeholder="e.g., Midterm Exam, Quiz 1"
                        />
                        {form.formState.errors.assessment_name && (
                            <p className="text-sm text-red-600">{form.formState.errors.assessment_name.message}</p>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="score">Score *</Label>
                            <Input
                                id="score"
                                type="number"
                                step="0.01"
                                {...form.register('score', { valueAsNumber: true })}
                                placeholder="85"
                            />
                            {form.formState.errors.score && (
                                <p className="text-sm text-red-600">{form.formState.errors.score.message}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="max_score">Max Score</Label>
                            <Input
                                id="max_score"
                                type="number"
                                {...form.register('max_score', { valueAsNumber: true })}
                                placeholder="100"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="weight">Weight (%)</Label>
                            <Input
                                id="weight"
                                type="number"
                                step="0.1"
                                {...form.register('weight', { valueAsNumber: true })}
                                placeholder="1.0"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="grade_letter">Letter Grade</Label>
                            <Input
                                id="grade_letter"
                                {...form.register('grade_letter')}
                                placeholder="A"
                                maxLength={2}
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="date_assessed">Date Assessed</Label>
                        <Input
                            id="date_assessed"
                            type="date"
                            {...form.register('date_assessed')}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="remarks">Remarks</Label>
                        <Textarea
                            id="remarks"
                            {...form.register('remarks')}
                            placeholder="Optional comments..."
                            rows={3}
                        />
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={createGrade.isPending}>
                            {createGrade.isPending ? 'Adding...' : 'Add Grade'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
