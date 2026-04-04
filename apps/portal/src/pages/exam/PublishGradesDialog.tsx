/**
 * Publish confirmation dialog for GradePublishing
 */

import ErrorIcon from "@mui/icons-material/Error";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import Box from "@mui/material/Box";

interface PublishGradesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedCount: number;
  isPublishing: boolean;
  publishProgress: number;
  onPublish: () => void;
}

export function PublishGradesDialog({
  open,
  onOpenChange,
  selectedCount,
  isPublishing,
  publishProgress,
  onPublish,
}: PublishGradesDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Publish Grades</DialogTitle>
          <DialogDescription>
            You are about to publish {selectedCount} assessment(s). This
            will make grades visible to students and parents.
          </DialogDescription>
        </DialogHeader>
        <Box sx={{ py: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2, bgcolor: 'yellow.50', borderRadius: '8px', border: 1, borderColor: 'yellow.200' }}>
            <ErrorIcon sx={{ height: 24, width: 24, color: 'warning.main' }} />
            <div>
              <Box component="p" sx={{ fontWeight: 500, color: 'warning.main' }}>This action will:</Box>
              <Box component="ul" sx={{ fontSize: '0.875rem', color: 'warning.main', listStyleType: 'disc', listStylePosition: 'inside', mt: 0.5 }}>
                <li>Make grades visible to students and parents</li>
                <li>Update the released_at timestamp</li>
                <li>Parents and students will be notified</li>
              </Box>
            </div>
          </Box>
          {isPublishing && (
            <Box sx={{ mt: 2 }}>
              <Progress value={publishProgress} sx={{ height: 8 }} />
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1, textAlign: 'center' }}>
                Publishing... {Math.round(publishProgress)}%
              </Box>
            </Box>
          )}
        </Box>
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isPublishing}
          >
            Cancel
          </Button>
          <Button onClick={onPublish} disabled={isPublishing}>
            {isPublishing
              ? "Publishing..."
              : `Publish ${selectedCount} Assessment(s)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
