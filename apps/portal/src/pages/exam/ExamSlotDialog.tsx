import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import AddIcon from "@mui/icons-material/Add";
import Box from "@mui/material/Box";

interface Course {
  id: string;
  code: string;
  name: string;
}

interface ExamSlotDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingExam: boolean;
  formData: {
    course_id: string;
    exam_date: string;
    start_time: string;
    end_time: string;
    venue: string;
    invigilator_id: string;
    term_id: string;
  };
  setFormData: (data: ExamSlotDialogProps['formData']) => void;
  onSubmit: (e: React.FormEvent) => void;
  onOpen: () => void;
  onClose: () => void;
  courses: Course[] | undefined;
  termName: string;
  isPending: boolean;
}

export function ExamSlotDialog({
  open,
  onOpenChange,
  editingExam,
  formData,
  setFormData,
  onSubmit,
  onOpen,
  onClose,
  courses,
  termName,
  isPending,
}: ExamSlotDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button onClick={onOpen}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Add Exam
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>{editingExam ? "Edit Exam" : "Add Exam"}</DialogTitle>
            <DialogDescription>
              Schedule an exam for {termName}
            </DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="course_id">Course *</Label>
              <Select
                value={formData.course_id}
                onValueChange={(value) => setFormData({ ...formData, course_id: value })}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select course" />
                </SelectTrigger>
                <SelectContent>
                  {courses?.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.code} - {course.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="exam_date">Exam Date *</Label>
              <Input
                id="exam_date"
                type="date"
                value={formData.exam_date}
                onChange={(e) => setFormData({ ...formData, exam_date: e.target.value })}
                required
              />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="start_time">Start Time *</Label>
                <Input
                  id="start_time"
                  type="time"
                  value={formData.start_time}
                  onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                  required
                />
              </Box>
              <Box sx={{ display: 'grid', gap: 1 }}>
                <Label htmlFor="end_time">End Time *</Label>
                <Input
                  id="end_time"
                  type="time"
                  value={formData.end_time}
                  onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                  required
                />
              </Box>
            </Box>

            <Box sx={{ display: 'grid', gap: 1 }}>
              <Label htmlFor="venue">Venue</Label>
              <Input
                id="venue"
                value={formData.venue}
                onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
                placeholder="e.g., Main Hall, Room 101"
              />
            </Box>
          </Box>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : editingExam ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
