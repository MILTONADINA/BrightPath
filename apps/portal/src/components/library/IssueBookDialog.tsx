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

interface IssueBookDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function IssueBookDialog({ open, onOpenChange }: IssueBookDialogProps) {
  const [issueDate, setIssueDate] = useState<Date>();
  const [dueDate, setDueDate] = useState<Date>();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Issue Book</DialogTitle>
          <DialogDescription>
            Issue a book to a student from the library
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="student">Student</Label>
            <Select>
              <SelectTrigger id="student">
                <SelectValue placeholder="Select student" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">John Kamau - 2024/001</SelectItem>
                <SelectItem value="2">Sarah Wanjiku - 2024/002</SelectItem>
                <SelectItem value="3">David Otieno - 2024/003</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="book">Book</Label>
            <Select>
              <SelectTrigger id="book">
                <SelectValue placeholder="Select book" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Mathematics for Secondary Schools</SelectItem>
                <SelectItem value="2">Things Fall Apart</SelectItem>
                <SelectItem value="3">Chemistry Practical Guide</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Issue Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                  >
                    <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    {issueDate ? format(issueDate, "PPP") : <span>Pick a date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent sx={{ width: 'auto', p: 0 }}>
                  <Calendar
                    mode="single"
                    selected={issueDate}
                    onSelect={setIssueDate}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Due Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                  >
                    <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    {dueDate ? format(dueDate, "PPP") : <span>Pick a date</span>}
                  </Button>
                </PopoverTrigger>
                <PopoverContent sx={{ width: 'auto', p: 0 }}>
                  <Calendar
                    mode="single"
                    selected={dueDate}
                    onSelect={setDueDate}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </Box>
          </Box>

          <Box sx={{ borderRadius: 2, bgcolor: 'grey.100', p: 2, fontSize: '0.875rem' }}>
            <Box component="p" sx={{ fontWeight: 500, mb: 1 }}>Borrowing Guidelines:</Box>
            <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, color: 'text.secondary' }}>
              <li>• Textbooks: Maximum 2 weeks</li>
              <li>• Literature: Maximum 3 weeks</li>
              <li>• Reference books: Library use only</li>
              <li>• Late returns incur fines</li>
            </Box>
          </Box>
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button>Issue Book</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
