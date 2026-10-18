import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { Student } from '@/lib/api/students';

interface KCPEStudentPickerProps {
  students: Student[];
  selectedStudent: string;
  search: string;
  page: number;
  total: number;
  hasMore: boolean;
  onSelectedStudentChange: (value: string) => void;
  onSearchChange: (value: string) => void;
  onPageChange: (page: number) => void;
}

export function KCPEStudentPicker({
  students,
  selectedStudent,
  search,
  page,
  total,
  hasMore,
  onSelectedStudentChange,
  onSearchChange,
  onPageChange,
}: KCPEStudentPickerProps) {
  return (
    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
      <TextField
        label="Search active students"
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
        size="small"
      />
      <Select value={selectedStudent} onValueChange={onSelectedStudentChange}>
        <SelectTrigger><SelectValue placeholder="Select student to track..." /></SelectTrigger>
        <SelectContent>
          {students.map((student) => (
            <SelectItem key={student.id} value={student.id}>
              {student.first_name} {student.last_name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</Button>
        <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{total} matching active students</Box>
        <Button variant="outline" size="sm" disabled={!hasMore} onClick={() => onPageChange(page + 1)}>Next</Button>
      </Box>
    </Box>
  );
}
