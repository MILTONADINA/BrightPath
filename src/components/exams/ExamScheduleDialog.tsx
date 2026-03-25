import { useState } from "react";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { Box } from "@mui/material";

interface CreateExamScheduleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateExamScheduleDialog({
  open,
  onOpenChange,
}: CreateExamScheduleDialogProps) {
  const [examDate, setExamDate] = useState<Date>();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle>Schedule Examination</DialogTitle>
          <DialogDescription>
            Create a new exam schedule with automatic conflict detection
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="subject">Subject</Label>
              <Select>
                <SelectTrigger id="subject">
                  <SelectValue placeholder="Select subject" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="math">Mathematics</SelectItem>
                  <SelectItem value="eng">English</SelectItem>
                  <SelectItem value="kis">Kiswahili</SelectItem>
                  <SelectItem value="chem">Chemistry</SelectItem>
                  <SelectItem value="phys">Physics</SelectItem>
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="class">Class</Label>
              <Select>
                <SelectTrigger id="class">
                  <SelectValue placeholder="Select class" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="f4e">Form 4 East</SelectItem>
                  <SelectItem value="f4w">Form 4 West</SelectItem>
                  <SelectItem value="f3e">Form 3 East</SelectItem>
                  <SelectItem value="f3w">Form 3 West</SelectItem>
                </SelectContent>
              </Select>
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Exam Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                  >
                    <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    {examDate ? format(examDate, "PPP") : <span>Pick a date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent sx={{ width: 'auto', p: 0 }}>
                  <Calendar
                    mode="single"
                    selected={examDate}
                    onSelect={setExamDate}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="duration">Duration (minutes)</Label>
              <Input id="duration" type="number" placeholder="120" defaultValue={120} />
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="startTime">Start Time</Label>
              <Input id="startTime" type="time" defaultValue="08:00" />
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="endTime">End Time</Label>
              <Input id="endTime" type="time" defaultValue="10:00" />
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="room">Examination Room</Label>
              <Select>
                <SelectTrigger id="room">
                  <SelectValue placeholder="Select room" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="halla">Hall A</SelectItem>
                  <SelectItem value="hallb">Hall B</SelectItem>
                  <SelectItem value="lab1">Lab 1</SelectItem>
                  <SelectItem value="lab2">Lab 2</SelectItem>
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="invigilator">Invigilator</Label>
              <Select>
                <SelectTrigger id="invigilator">
                  <SelectValue placeholder="Select invigilator" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Mr. Ochieng</SelectItem>
                  <SelectItem value="2">Ms. Wanjiku</SelectItem>
                  <SelectItem value="3">Mrs. Achieng</SelectItem>
                </SelectContent>
              </Select>
            </Box>
          </Box>

          <Box sx={{ borderRadius: 2, bgcolor: 'grey.100', p: 2, fontSize: '0.875rem' }}>
            <Box component="p" sx={{ fontWeight: 500, mb: 1 }}>Auto Conflict Detection:</Box>
            <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, color: 'text.secondary' }}>
              <li>• Room availability will be checked</li>
              <li>• Invigilator schedule will be verified</li>
              <li>• Student exam conflicts will be detected</li>
              <li>• Conflicts will be highlighted for resolution</li>
            </Box>
          </Box>
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button>Schedule Exam</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
