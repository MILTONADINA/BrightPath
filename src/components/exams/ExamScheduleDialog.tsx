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
import { cn } from "@/lib/utils";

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
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Schedule Examination</DialogTitle>
          <DialogDescription>
            Create a new exam schedule with automatic conflict detection
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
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
            </div>

            <div className="space-y-2">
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
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Exam Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !examDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarTodayIcon className="mr-2 h-4 w-4" />
                    {examDate ? format(examDate, "PPP") : <span>Pick a date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={examDate}
                    onSelect={setExamDate}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label htmlFor="duration">Duration (minutes)</Label>
              <Input id="duration" type="number" placeholder="120" defaultValue={120} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="startTime">Start Time</Label>
              <Input id="startTime" type="time" defaultValue="08:00" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="endTime">End Time</Label>
              <Input id="endTime" type="time" defaultValue="10:00" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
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
            </div>

            <div className="space-y-2">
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
            </div>
          </div>

          <div className="rounded-lg bg-muted p-4 text-sm">
            <p className="font-medium mb-2">Auto Conflict Detection:</p>
            <ul className="space-y-1 text-muted-foreground">
              <li>• Room availability will be checked</li>
              <li>• Invigilator schedule will be verified</li>
              <li>• Student exam conflicts will be detected</li>
              <li>• Conflicts will be highlighted for resolution</li>
            </ul>
          </div>
        </div>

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
