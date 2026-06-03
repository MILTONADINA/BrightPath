import CancelIcon from "@mui/icons-material/Cancel";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PeopleIcon from "@mui/icons-material/People";
import VisibilityIcon from "@mui/icons-material/Visibility";
import WarningIcon from "@mui/icons-material/Warning";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { type AssessmentCompletion } from "@/lib/api/exams";
import Box from "@mui/material/Box";

interface CompletenessTableProps {
  filteredData: AssessmentCompletion[];
  onViewMissing: (item: AssessmentCompletion) => void;
}

export function CompletenessTable({ filteredData, onViewMissing }: CompletenessTableProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <PeopleIcon sx={{ height: 20, width: 20 }} />
          Grade Entry Status
        </CardTitle>
        <CardDescription>
          Assessment x Class x Subject completion tracking
        </CardDescription>
      </CardHeader>
      <CardContent>
        {filteredData.length === 0 ? (
          <Alert>
            <WarningIcon sx={{ height: 16, width: 16 }} />
            <AlertDescription>
              No grade data found for the selected filters. Make sure assessments have been created and grades entered.
            </AlertDescription>
          </Alert>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Assessment</TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Status</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredData.map((item, idx) => (
                <TableRow key={idx}>
                  <TableCell>
                    <Box>
                      <Box component="p" sx={{ fontWeight: 500 }}>{item.assessment_name}</Box>
                      <Badge variant="outline" className="text-xs" sx={{ mt: 0.5 }}>
                        {item.assessment_type}
                      </Badge>
                    </Box>
                  </TableCell>
                  <TableCell>{item.class_name}</TableCell>
                  <TableCell>{item.subject_name}</TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 150 }}>
                      <Progress value={item.completion_rate} sx={{ height: 8, flex: 1 }} />
                      <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary', width: 80 }}>
                        {item.graded_students}/{item.total_students} ({item.completion_rate}%)
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell>
                    {item.is_complete ? (
                      <Badge variant="default" className="bg-green-600">
                        <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                        Complete
                      </Badge>
                    ) : item.completion_rate >= 50 ? (
                      <Badge variant="secondary">
                        <WarningIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                        Partial
                      </Badge>
                    ) : (
                      <Badge variant="destructive">
                        <CancelIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                        Missing
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell sx={{ textAlign: 'right' }}>
                    {!item.is_complete && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onViewMissing(item)}
                      >
                        <VisibilityIcon sx={{ mr: 1, height: 16, width: 16 }} />
                        View Missing
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
