import Box from "@mui/material/Box";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AssessmentMarksFieldsProps {
  date: string;
  totalMarks: number;
  passingMarks: number;
  onDateChange: (value: string) => void;
  onTotalMarksChange: (value: number) => void;
  onPassingMarksChange: (value: number) => void;
}

export function AssessmentMarksFields({
  date,
  totalMarks,
  passingMarks,
  onDateChange,
  onTotalMarksChange,
  onPassingMarksChange,
}: AssessmentMarksFieldsProps) {
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 2 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="date">Date</Label>
        <Input
          id="date"
          type="date"
          value={date}
          onChange={(e) => onDateChange(e.target.value)}
        />
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="total_marks">Total Marks *</Label>
        <Input
          id="total_marks"
          type="number"
          min="1"
          max="1000"
          value={totalMarks}
          onChange={(e) => {
            const value = parseInt(e.target.value) || 0;
            onTotalMarksChange(Math.min(Math.max(value, 1), 1000));
          }}
          required
        />
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Label htmlFor="passing_marks">Passing Marks</Label>
        <Input
          id="passing_marks"
          type="number"
          min="0"
          max={totalMarks}
          value={passingMarks}
          onChange={(e) => {
            const value = parseInt(e.target.value) || 0;
            onPassingMarksChange(Math.min(Math.max(value, 0), totalMarks));
          }}
        />
      </Box>
    </Box>
  );
}
