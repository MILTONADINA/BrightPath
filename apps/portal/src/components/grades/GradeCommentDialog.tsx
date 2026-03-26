import { useState } from "react";
import Box from "@mui/material/Box";
import ChatIcon from "@mui/icons-material/Chat";
import SaveIcon from "@mui/icons-material/Save";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/useToast";

interface GradeCommentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  gradeId?: string;
  studentName?: string;
  courseName?: string;
}

export function GradeCommentDialog({
  open,
  onOpenChange,
  gradeId: _gradeId,
  studentName,
  courseName,
}: GradeCommentDialogProps) {
  const { toast } = useToast();
  const [comment, setComment] = useState("");
  const [performance, setPerformance] = useState<string>("");

  const quickComments = [
    "Excellent work! Keep it up.",
    "Good effort. Can improve with more practice.",
    "Needs to focus more on assignments.",
    "Shows great understanding of concepts.",
    "Requires extra support in this subject.",
  ];

  const handleSave = () => {
    if (!comment.trim()) {
      toast({
        title: "Comment required",
        description: "Please add a comment before saving",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Comment saved",
      description: "Your feedback has been added to the grade",
    });

    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ChatIcon sx={{ height: 20, width: 20 }} />
            Add Teacher Comment
          </DialogTitle>
          <DialogDescription>
            Provide feedback for {studentName} - {courseName}
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {/* Performance Rating */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="performance">Performance Level</Label>
            <Select value={performance} onValueChange={setPerformance}>
              <SelectTrigger id="performance">
                <SelectValue placeholder="Select performance level" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="excellent">Excellent</SelectItem>
                <SelectItem value="good">Good</SelectItem>
                <SelectItem value="satisfactory">Satisfactory</SelectItem>
                <SelectItem value="needs-improvement">Needs Improvement</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          {/* Quick Comments */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Quick Comments</Label>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {quickComments.map((qc) => (
                <Button
                  key={qc}
                  variant="outline"
                  size="sm"
                  onClick={() => setComment(qc)}
                >
                  {qc}
                </Button>
              ))}
            </Box>
          </Box>

          {/* Custom Comment */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="comment">Teacher Comment</Label>
            <Textarea
              id="comment"
              placeholder="Write your feedback here..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={6}
            />
            <Box component="p" sx={{  fontSize: '0.75rem' ,  color: 'text.secondary'  }}>
              {comment.length}/500 characters
            </Box>
          </Box>
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave}>
            <SaveIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Save Comment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
