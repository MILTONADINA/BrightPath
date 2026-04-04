import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PeopleIcon from "@mui/icons-material/People";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Box from "@mui/material/Box";

interface GradeEntryProgressCardProps {
  totalStudents: number;
  enteredCount: number;
  assessmentType: string;
}

export function GradeEntryProgressCard({
  totalStudents,
  enteredCount,
  assessmentType,
}: GradeEntryProgressCardProps) {
  return (
    <Card>
      <CardContent sx={{ py: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PeopleIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              <Box component="span" sx={{ fontSize: '0.875rem' }}>{totalStudents} students</Box>
            </Box>
            <Badge variant={enteredCount === totalStudents ? "default" : "secondary"}>
              {enteredCount === totalStudents ? (
                <><CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} /> Complete</>
              ) : (
                <>{enteredCount}/{totalStudents} entered</>
              )}
            </Badge>
          </Box>
          <Badge variant="outline">{assessmentType}</Badge>
        </Box>
      </CardContent>
    </Card>
  );
}
