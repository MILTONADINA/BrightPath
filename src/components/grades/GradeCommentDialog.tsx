import { useState } from "react";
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
import { useToast } from "@/hooks/use-toast";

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
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ChatIcon className="h-5 w-5" />
            Add Teacher Comment
          </DialogTitle>
          <DialogDescription>
            Provide feedback for {studentName} - {courseName}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Performance Rating */}
          <div className="space-y-2">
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
          </div>

          {/* Quick Comments */}
          <div className="space-y-2">
            <Label>Quick Comments</Label>
            <div className="flex flex-wrap gap-2">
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
            </div>
          </div>

          {/* Custom Comment */}
          <div className="space-y-2">
            <Label htmlFor="comment">Teacher Comment</Label>
            <Textarea
              id="comment"
              placeholder="Write your feedback here..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={6}
            />
            <p className="text-xs text-muted-foreground">
              {comment.length}/500 characters
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave}>
            <SaveIcon className="mr-2 h-4 w-4" />
            Save Comment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}