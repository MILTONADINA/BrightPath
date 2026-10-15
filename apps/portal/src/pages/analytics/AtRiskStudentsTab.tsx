import PersonIcon from "@mui/icons-material/Person";
import TrendingDownIcon from "@mui/icons-material/TrendingDown";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { format } from "date-fns";
import Box from "@mui/material/Box";

const riskBadgeColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
  critical: "destructive",
  high: "warning",
  moderate: "warning",
  low: "success",
};

// Local RiskScore mirrors the API's StudentRiskScore shape so the
// AtRiskStudentsTab renders correctly when the predictive backend is
// enabled. Kept as a local type to decouple the tab from the API package.
interface RiskScore {
  student_id: string;
  student_name?: string;
  risk_score: number;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  factors?: Array<{ factor: string; weight: number; description: string }>;
  calculated_at?: string;
  id?: string;
  overall_risk?: string;
  attendance_risk?: number;
  grade_risk?: number;
  assignment_risk?: number;
  updated_at?: string;
  students?: {
    first_name?: string;
    last_name?: string;
    class?: { name?: string };
  };
}

interface AtRiskStudentsTabProps {
  riskScores: RiskScore[] | undefined;
}

export function AtRiskStudentsTab({ riskScores }: AtRiskStudentsTabProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>At-Risk Students</CardTitle>
        <CardDescription>Students with high or critical risk scores</CardDescription>
      </CardHeader>
      <CardContent>
        {riskScores && riskScores.filter((s) => ["critical", "high"].includes(s.overall_risk)).length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Class</TableHead>
                <TableHead sx={{ textAlign: 'center' }}>Overall</TableHead>
                <TableHead sx={{ textAlign: 'center' }}>Attendance</TableHead>
                <TableHead sx={{ textAlign: 'center' }}>Grades</TableHead>
                <TableHead sx={{ textAlign: 'center' }}>Assignments</TableHead>
                <TableHead>Last Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {riskScores
                .filter((s) => ["critical", "high"].includes(s.overall_risk))
                .map((score) => (
                  <TableRow key={score.id}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                        <Box component="span" sx={{ fontWeight: 500 }}>
                          {score.students?.first_name} {score.students?.last_name}
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell>{score.students?.class?.name || "-"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge variant={riskBadgeColors[score.overall_risk || '']}>
                        {score.overall_risk || '-'}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
                        {(score.attendance_risk ?? 0) > 60 ? (
                          <TrendingDownIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                        ) : (
                          <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                        )}
                        <span>{score.attendance_risk ?? 0}%</span>
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{score.grade_risk ?? 0}%</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>{score.assignment_risk ?? 0}%</TableCell>
                    <TableCell>
                      {score.updated_at
                        ? format(new Date(score.updated_at), "MMM d, yyyy")
                        : "-"}
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        ) : (
          <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
            <PersonIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
            <p>No high-risk students found</p>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
