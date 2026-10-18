import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import TableChartIcon from "@mui/icons-material/TableChart";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useState } from "react";
import { useAssessments } from "@/hooks/useGrades";
import { useNavigate } from "react-router-dom";
import { ASSESSMENT_TYPES } from "@/lib/constants/grades";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";
import { gradeEntryPath, gradeEntryUnavailableReason } from "./assessmentView";

export function GradeEntryTab() {
  const [selectedAssessment, setSelectedAssessment] = useState<string>("");
  const { data: assessments, isLoading, error, refetch } = useAssessments();
  const navigate = useNavigate();
  const assessment = assessments?.find((item) => item.id === selectedAssessment);
  const destination = assessment ? gradeEntryPath(assessment) : null;
  const unavailableReason = assessment ? gradeEntryUnavailableReason(assessment) : null;

  const handleEnterGrades = () => {
    if (destination) void navigate(destination); // navigate result is handled by the router
  };

  return (
    <Card>
      <CardHeader sx={{ p: { md: 3 } }}>
        <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>
          Grade Entry
        </CardTitle>
        <CardDescription sx={{ fontSize: { md: '0.875rem' }, mt: { sm: 0.5 } }}>
          Select an assessment to enter or edit student grades
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ p: { md: 3 } }}>
        <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2.5 } }}>
          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, gap: { md: 2 } }}>
            <Select
              value={selectedAssessment}
              onValueChange={setSelectedAssessment}
            >
              <SelectTrigger sx={{ flex: 1, minHeight: { md: '40px' }, fontSize: { md: '0.875rem' } }}>
                <SelectValue placeholder="Select assessment" />
              </SelectTrigger>
              <SelectContent>
                {assessments?.map((assessment) => (
                  <SelectItem
                    key={assessment.id}
                    value={assessment.id}
                    sx={{ fontSize: { md: '0.875rem' }, py: { md: 1 } }}
                  >
                    {assessment.name} - {assessment.classes?.name || "Class unassigned"}
                    {assessment.subjects?.code && ` (${assessment.subjects.code})`}
                    <Box component="span" sx={{ ml: 1, color: 'text.secondary', fontSize: '0.75rem' }}>
                      {ASSESSMENT_TYPES.find(
                        (t) => t.value === assessment.type
                      )?.label || assessment.type}
                    </Box>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={handleEnterGrades}
              disabled={!selectedAssessment || !destination}
              title={unavailableReason ?? undefined}
  sx={{ width: { sm: 'auto' }, minHeight: { md: '40px' }, fontSize: { md: '0.875rem' } }}
            >
              <TableChartIcon sx={{ mr: { sm: 1 }, height: { md: 16 }, width: { md: 16 } }} />
              Enter Grades
            </Button>
          </Box>

          {isLoading ? (
            <Box role="status" sx={{ py: 4, textAlign: "center" }}>Loading assessments…</Box>
          ) : error ? (
            <ErrorState error={error} title="Assessments unavailable" retry={() => void refetch()} />
          ) : !assessments || assessments.length === 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { md: 6 }, textAlign: 'center', borderRadius: 2, border: '2px dashed', borderColor: 'divider' }}>
              <TableChartIcon sx={{ height: { md: 48 }, width: { md: 48 }, color: 'text.secondary', mb: { md: 2 } }} />
              <Box component="h3" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 600, mb: { sm: 1 } }}>
                No Assessments Available
              </Box>
              <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary', mb: 2, maxWidth: 'md' }}>
                Create an assessment first in the Assessments tab
              </Box>
            </Box>
          ) : unavailableReason ? (
            <Box role="alert" sx={{ borderRadius: 2, border: 1, borderColor: 'warning.main', p: 3 }}>
              {unavailableReason}
            </Box>
          ) : selectedAssessment ? (
            <Box sx={{ borderRadius: 2, border: 1, borderColor: 'divider', p: { md: 3 }, textAlign: 'center', bgcolor: 'action.hover' }}>
              <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>
                Click "Enter Grades" to open the grade entry interface
              </Box>
            </Box>
          ) : (
            <Box sx={{ borderRadius: 2, border: 1, borderColor: 'divider', p: { md: 3 }, textAlign: 'center', bgcolor: 'action.hover' }}>
              <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>
                Select an assessment to begin entering grades
              </Box>
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
