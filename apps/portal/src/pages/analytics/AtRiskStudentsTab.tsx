import PersonIcon from "@mui/icons-material/Person";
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
import type { StudentRiskScore } from "@/lib/api/analytics";

const riskBadgeColors: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
  critical: "destructive",
  high: "warning",
  moderate: "warning",
  low: "success",
};

interface AtRiskStudentsTabProps {
  riskScores: StudentRiskScore[] | undefined;
}

export function AtRiskStudentsTab({ riskScores }: AtRiskStudentsTabProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>At-Risk Students</CardTitle>
        <CardDescription>Students with high or critical risk scores</CardDescription>
      </CardHeader>
      <CardContent>
        {riskScores && riskScores.filter((s) => ["critical", "high"].includes(s.risk_level)).length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Class</TableHead>
                <TableHead sx={{ textAlign: 'center' }}>Overall</TableHead>
                <TableHead sx={{ textAlign: 'center' }}>Attendance</TableHead>
                <TableHead sx={{ textAlign: 'center' }}>Grades</TableHead>
                <TableHead>Last Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {riskScores
                .filter((s) => ["critical", "high"].includes(s.risk_level))
                .map((score) => (
                  <TableRow key={score.student_id}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <PersonIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
                        <Box component="span" sx={{ fontWeight: 500 }}>
                          {score.student_name ?? "—"}
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell>{"—"}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      <Badge variant={riskBadgeColors[score.risk_level]}>
                        {score.risk_level}
                      </Badge>
                      <Box component="span" sx={{ display: 'block' }}>
                        {score.risk_score}%
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {score.factors.find((factor) => factor.factor === 'attendance')?.description ?? "—"}
                    </TableCell>
                    <TableCell sx={{ textAlign: 'center' }}>
                      {score.factors.find((factor) => factor.factor === 'academic')?.description ?? "—"}
                    </TableCell>
                    <TableCell>
                      {score.calculated_at
                        ? format(new Date(score.calculated_at), "MMM d, yyyy")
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
