import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileSpreadsheet } from "lucide-react";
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
      <CardHeader>
        <CardTitle>Grade Entry</CardTitle>
        <CardDescription>
          Select an assessment to enter or edit student grades
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          <div className="flex gap-4">
            <Select
              value={selectedAssessment}
              onValueChange={setSelectedAssessment}
            >
              <SelectTrigger className="flex-1">
                <SelectValue placeholder="Select assessment" />
              </SelectTrigger>
              <SelectContent>
                {assessments?.map((assessment) => (
                  <SelectItem key={assessment.id} value={assessment.id}>
                    {assessment.name} - {assessment.class_sections?.name}
                    {assessment.courses && ` (${assessment.courses.code})`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              onClick={handleEnterGrades}
              disabled={!selectedAssessment}
            >
              <FileSpreadsheet className="mr-2 h-4 w-4" />
              Enter Grades
            </Button>
          </div>

          {!assessments || assessments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center border-2 border-dashed rounded-lg">
              <FileSpreadsheet className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Assessments Available</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Create an assessment first in the Assessments tab
              </p>
            </div>
          ) : selectedAssessment ? (
            <div className="rounded-lg border bg-muted/50 p-6 text-center">
              <p className="text-sm text-muted-foreground">
                Click "Enter Grades" to open the grade entry interface
              </p>
            </div>
          ) : (
            <div className="rounded-lg border bg-muted/50 p-6 text-center">
              <p className="text-sm text-muted-foreground">
                Select an assessment to begin entering grades
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
