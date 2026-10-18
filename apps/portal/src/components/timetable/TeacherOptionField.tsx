import Box from "@mui/material/Box";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ScheduleTeacher } from "@/hooks/useScheduleCreator";

interface TeacherOptionFieldProps {
  value: string;
  search: string;
  teachers: ScheduleTeacher[];
  isLoading: boolean;
  error: Error | null;
  onChange: (value: string) => void;
  onSearchChange: (value: string) => void;
  onRetry: () => void;
}

export function TeacherOptionField({
  value,
  search,
  teachers,
  isLoading,
  error,
  onChange,
  onSearchChange,
  onRetry,
}: TeacherOptionFieldProps) {
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      <Label htmlFor="teacher_search">Teacher (Optional)</Label>
      <Input
        id="teacher_search"
        aria-label="Search teachers"
        placeholder="Search teachers by name or staff number"
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
      />
      {error && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={onRetry}>
              Retry
            </Button>
          }
        >
          Teacher options could not be loaded. Retry before saving this slot.
        </Alert>
      )}
      <Select value={value} onValueChange={onChange} disabled={isLoading || Boolean(error)}>
        <SelectTrigger>
          <SelectValue placeholder={isLoading ? "Loading teachers..." : "Select teacher"} />
        </SelectTrigger>
        <SelectContent>
          {teachers.map((teacher) => (
            <SelectItem key={teacher.id} value={teacher.id}>
              {teacher.profiles?.full_name || teacher.staff_number || "Unnamed teacher"}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {isLoading && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "text.secondary" }}>
          <CircularProgress size={16} /> Loading authoritative teacher options…
        </Box>
      )}
    </Box>
  );
}
