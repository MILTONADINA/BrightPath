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
import { Alert, Box, Typography } from "@mui/material";
import { useLibraryBooks, useBorrowBook } from "@/hooks/useLibrary";
import { useStudents } from "@/hooks/queries/useStudents";
import { toast } from "sonner";
import { isDueDateBeforeBorrowingDate } from './issue-book-dates';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import { tenantToday } from '@/lib/date/tenant-day';

interface IssueBookDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function IssueBookDialog({ open, onOpenChange }: IssueBookDialogProps) {
  const { locale, isLoading: configLoading } = useTenantConfig();
  const [dueDate, setDueDate] = useState<Date>();
  // INV-TIME-001: the backend stamps library_borrowings.borrowed_date from the
  // tenant zone. A viewer-local `new Date()` made this guard disagree with it.
  const borrowingDay = configLoading ? '' : tenantToday(locale.timezone);
  const [studentId, setStudentId] = useState("");
  const [bookId, setBookId] = useState("");
  const [bookSearch, setBookSearch] = useState("");

  // A failed borrower lookup must NOT look like "this school has no students".
  // GET /students is role-gated, so a role without the read used to get a
  // silently empty dropdown and no way to tell why nothing was selectable.
  const { data: students, isLoading: studentsLoading, isError: studentsFailed } = useStudents();
  const studentList = students ?? [];
  const noStudents = !studentsLoading && !studentsFailed && studentList.length === 0;
  const normalizedBookSearch = bookSearch.trim();
  const {
    data: books,
    isLoading: booksLoading,
    isError: booksFailed,
    refetch: refetchBooks,
  } = useLibraryBooks({
    available: true,
    ...(normalizedBookSearch ? { search: normalizedBookSearch } : {}),
  });
  const borrowBook = useBorrowBook();

  const handleIssue = () => {
    if (configLoading) {
      toast.error("School timezone is still loading");
      return;
    }
    if (studentsFailed) {
      toast.error("Student list failed to load. Reload the page before issuing a book.");
      return;
    }
    if (booksFailed || booksLoading) {
      toast.error("Available books are not ready. Retry the catalogue before issuing.");
      return;
    }
    if (!studentId || !bookId) {
      toast.error("Please select a student and a book");
      return;
    }
    if (!dueDate) {
      toast.error("Please pick a due date");
      return;
    }
    if (isDueDateBeforeBorrowingDate(dueDate, borrowingDay)) {
      toast.error("Due date cannot be before the borrowing date");
      return;
    }
    borrowBook.mutate(
      {
        bookId,
        borrowerId: studentId,
        borrowerType: "student",
        dueDate: format(dueDate, "yyyy-MM-dd"),
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          setStudentId("");
          setBookId("");
          setBookSearch("");
          setDueDate(undefined);
        },
      },
    );
  };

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
            {studentsFailed ? (
              <Alert severity="error">
                Could not load the student list. Reload the page and try again.
              </Alert>
            ) : (
              <>
                <Select value={studentId} onValueChange={setStudentId}>
                  <SelectTrigger id="student">
                    <SelectValue placeholder="Select student" />
                  </SelectTrigger>
                  <SelectContent>
                    {studentList.map((student) => (
                      <SelectItem key={student.id} value={student.id}>
                        {student.first_name} {student.last_name}
                        {student.admission_number ? ` - ${student.admission_number}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {noStudents ? (
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    No enrolled students to issue to.
                  </Typography>
                ) : null}
              </>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="book">Book</Label>
            <Input
              id="book-search"
              aria-label="Search books by title or ISBN"
              placeholder="Search by title or ISBN..."
              value={bookSearch}
              onChange={(event) => setBookSearch(event.target.value)}
            />
            {booksFailed ? (
              <Alert severity="error" action={
                <Button type="button" size="sm" onClick={() => void refetchBooks()}>
                  Retry
                </Button>
              }>
                Available books could not be loaded.
              </Alert>
            ) : (
              <>
                <Select value={bookId} onValueChange={setBookId} disabled={booksLoading}>
                  <SelectTrigger id="book">
                    <SelectValue placeholder={booksLoading ? "Loading books..." : "Select book"} />
                  </SelectTrigger>
                  <SelectContent>
                    {books?.map((book) => (
                      <SelectItem key={book.id} value={book.id}>
                        {book.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {!booksLoading && books?.length === 0 && (
                  <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    No available books match this search.
                  </Typography>
                )}
              </>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Due Date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                >
                  <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  {dueDate ? format(dueDate, "PPP") : <Box component="span">Pick a date</Box>}
                </Button>
              </PopoverTrigger>
              <PopoverContent sx={{ width: 'auto', p: 0 }}>
                <Calendar
                  mode="single"
                  selected={dueDate}
                  onSelect={setDueDate}
                  disabled={(date) => !borrowingDay || isDueDateBeforeBorrowingDate(date, borrowingDay)}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </Box>

          <Box sx={{ borderRadius: 2, bgcolor: 'grey.100', p: 2, fontSize: '0.875rem' }}>
            <Box component="p" sx={{ fontWeight: 500, mb: 1 }}>Borrowing Guidelines:</Box>
            <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, color: 'text.secondary' }}>
              <Box component="li">Textbooks: Maximum 2 weeks</Box>
              <Box component="li">Literature: Maximum 3 weeks</Box>
              <Box component="li">Reference books: Library use only</Box>
              <Box component="li">Late returns incur fines</Box>
            </Box>
          </Box>
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleIssue} disabled={borrowBook.isPending || studentsFailed || booksFailed || booksLoading || configLoading}>
            {borrowBook.isPending ? "Issuing..." : "Issue Book"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
