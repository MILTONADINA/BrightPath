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

export function GradeEntryTab() {
  const [selectedAssessment, setSelectedAssessment] = useState<string>("");
  const { data: assessments } = useAssessments();
  const navigate = useNavigate();

  const handleEnterGrades = () => {
    if (selectedAssessment) {
      navigate(`/grades/enter/${selectedAssessment}`);
    }
  };

  return (
    <Card>
      <CardHeader className="p-6 sm:p-5 md:p-6">
        <CardTitle className="text-2xl sm:text-xl md:text-lg">
          Grade Entry
        </CardTitle>
        <CardDescription className="text-lg sm:text-base md:text-sm mt-2 sm:mt-1">
          Select an assessment to enter or edit student grades
        </CardDescription>
      </CardHeader>
      <CardContent className="p-6 sm:p-5 md:p-6">
        <div className="space-y-6 sm:space-y-5">
          <div className="flex flex-col sm:flex-row gap-4 sm:gap-3 md:gap-4">
            <Select
              value={selectedAssessment}
              onValueChange={setSelectedAssessment}
            >
              <SelectTrigger className="flex-1 min-h-[56px] sm:min-h-[48px] md:min-h-[40px] text-lg sm:text-base md:text-sm">
                <SelectValue placeholder="Select assessment" />
              </SelectTrigger>
              <SelectContent>
                {assessments?.map((assessment) => (
                  <SelectItem
                    key={assessment.id}
                    value={assessment.id}
                    className="text-lg sm:text-base md:text-sm py-4 sm:py-3 md:py-2"
                  >
                    {assessment.name} - {assessment.class_sections?.name}
                    {assessment.courses && ` (${assessment.courses.code})`}
                    <span className="ml-2 text-muted-foreground text-xs">
                      {ASSESSMENT_TYPES.find(
                        (t) => t.value === assessment.assessment_type
                      )?.label || assessment.assessment_type}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={handleEnterGrades}
              disabled={!selectedAssessment}
              className="w-full sm:w-auto min-h-[56px] sm:min-h-[48px] md:min-h-[40px] text-lg sm:text-base md:text-sm touch-manipulation"
            >
              <TableChartIcon className="mr-3 sm:mr-2 h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4" />
              Enter Grades
            </Button>
          </div>

          {!assessments || assessments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 sm:py-14 md:py-12 text-center border-2 border-dashed rounded-lg">
              <TableChartIcon className="h-20 w-20 sm:h-16 sm:w-16 md:h-12 md:w-12 text-muted-foreground mb-6 sm:mb-5 md:mb-4" />
              <h3 className="text-2xl sm:text-xl md:text-lg font-semibold mb-3 sm:mb-2">
                No Assessments Available
              </h3>
              <p className="text-base sm:text-sm md:text-sm text-muted-foreground mb-4 max-w-md">
                Create an assessment first in the Assessments tab
              </p>
            </div>
          ) : selectedAssessment ? (
            <div className="rounded-lg border bg-muted/50 p-8 sm:p-7 md:p-6 text-center">
              <p className="text-base sm:text-sm md:text-sm text-muted-foreground">
                Click "Enter Grades" to open the grade entry interface
              </p>
            </div>
          ) : (
            <div className="rounded-lg border bg-muted/50 p-8 sm:p-7 md:p-6 text-center">
              <p className="text-base sm:text-sm md:text-sm text-muted-foreground">
                Select an assessment to begin entering grades
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
