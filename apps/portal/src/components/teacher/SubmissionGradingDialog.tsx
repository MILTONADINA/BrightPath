/**
 * Submission Grading & Return Dialogs
 * Grade submissions and return them to students for revision
 */

import Box from '@mui/material/Box';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { SubmissionWithDetails } from '@/hooks/useAssignments';
import { gradeScoreError } from './gradeScore';

interface GradeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedSubmission: SubmissionWithDetails | null;
  totalPoints: number;
  gradeScore: string;
  onGradeScoreChange: (score: string) => void;
  gradeGrade: string;
  onGradeGradeChange: (grade: string) => void;
  gradeFeedback: string;
  onGradeFeedbackChange: (feedback: string) => void;
  onSubmit: () => void;
  isPending: boolean;
}

export function GradeDialog({
  open,
  onOpenChange,
  selectedSubmission,
  totalPoints,
  gradeScore,
  onGradeScoreChange,
  gradeGrade,
  onGradeGradeChange,
  gradeFeedback,
  onGradeFeedbackChange,
  onSubmit,
  isPending,
}: GradeDialogProps) {
  const scoreError = gradeScoreError(gradeScore, totalPoints);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'md' }}>
        <DialogHeader>
          <DialogTitle>Grade Submission</DialogTitle>
          <DialogDescription>{selectedSubmission?.student?.profile?.full_name}</DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="score">Score (out of {totalPoints})</Label>
              <Input
                id="score"
                type="text"
                inputMode="decimal"
                value={gradeScore}
                onChange={(e) => onGradeScoreChange(e.target.value)}
                aria-invalid={Boolean(scoreError)}
                aria-describedby="score-error"
              />
              {scoreError && (
                <Box
                  id="score-error"
                  role="alert"
                  sx={{ fontSize: '0.75rem', color: 'error.main' }}
                >
                  {scoreError}
                </Box>
              )}
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="grade">Grade (optional)</Label>
              <Select value={gradeGrade} onValueChange={onGradeGradeChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="A+">A+</SelectItem>
                  <SelectItem value="A">A</SelectItem>
                  <SelectItem value="A-">A-</SelectItem>
                  <SelectItem value="B+">B+</SelectItem>
                  <SelectItem value="B">B</SelectItem>
                  <SelectItem value="B-">B-</SelectItem>
                  <SelectItem value="C+">C+</SelectItem>
                  <SelectItem value="C">C</SelectItem>
                  <SelectItem value="C-">C-</SelectItem>
                  <SelectItem value="D">D</SelectItem>
                  <SelectItem value="F">F</SelectItem>
                </SelectContent>
              </Select>
            </Box>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="feedback">Feedback</Label>
            <Textarea
              id="feedback"
              placeholder="Provide feedback for the student..."
              value={gradeFeedback}
              onChange={(e) => onGradeFeedbackChange(e.target.value)}
              rows={4}
            />
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={isPending || Boolean(scoreError)}>
            {isPending ? 'Saving...' : 'Save Grade'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ReturnDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedSubmission: SubmissionWithDetails | null;
  returnFeedback: string;
  onReturnFeedbackChange: (feedback: string) => void;
  onSubmit: () => void;
  isPending: boolean;
}

export function ReturnDialog({
  open,
  onOpenChange,
  selectedSubmission,
  returnFeedback,
  onReturnFeedbackChange,
  onSubmit,
  isPending,
}: ReturnDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: 'md' }}>
        <DialogHeader>
          <DialogTitle>Return for Revision</DialogTitle>
          <DialogDescription>
            Return this submission to {selectedSubmission?.student?.profile?.full_name} for
            revision. They will be able to resubmit.
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="returnFeedback">Feedback (required)</Label>
            <Textarea
              id="returnFeedback"
              placeholder="Explain what needs to be revised..."
              value={returnFeedback}
              onChange={(e) => onReturnFeedbackChange(e.target.value)}
              rows={4}
            />
          </Box>
        </Box>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={isPending || !returnFeedback.trim()}>
            {isPending ? 'Returning...' : 'Return to Student'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
