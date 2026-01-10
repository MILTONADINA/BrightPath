import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import SaveIcon from "@mui/icons-material/Save";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export function GradeScaleSettings() {
  const { profile } = useAuth();
  const [gradeScale, setGradeScale] = useState([
    { id: "1", grade: "A", minScore: 80, maxScore: 100, points: 12, description: "Excellent" },
    { id: "2", grade: "A-", minScore: 75, maxScore: 79, points: 11, description: "Very Good" },
    { id: "3", grade: "B+", minScore: 70, maxScore: 74, points: 10, description: "Good" },
    { id: "4", grade: "B", minScore: 65, maxScore: 69, points: 9, description: "Above Average" },
    { id: "5", grade: "B-", minScore: 60, maxScore: 64, points: 8, description: "Average" },
    { id: "6", grade: "C+", minScore: 55, maxScore: 59, points: 7, description: "Below Average" },
    { id: "7", grade: "C", minScore: 50, maxScore: 54, points: 6, description: "Fair" },
    { id: "8", grade: "C-", minScore: 45, maxScore: 49, points: 5, description: "Pass" },
    { id: "9", grade: "D+", minScore: 40, maxScore: 44, points: 4, description: "Weak Pass" },
    { id: "10", grade: "D", minScore: 35, maxScore: 39, points: 3, description: "Poor" },
    { id: "11", grade: "D-", minScore: 30, maxScore: 34, points: 2, description: "Very Poor" },
    { id: "12", grade: "E", minScore: 0, maxScore: 29, points: 1, description: "Fail" },
  ]);

  const addGrade = () => {
    setGradeScale([
      ...gradeScale,
      { id: crypto.randomUUID(), grade: "", minScore: 0, maxScore: 0, points: 0, description: "" },
    ]);
  };

  const removeGrade = (index: number) => {
    setGradeScale(gradeScale.filter((_, i) => i !== index));
  };

  const updateGrade = (index: number, field: string, value: string | number) => {
    const updated = [...gradeScale];
    updated[index] = { ...updated[index], [field]: value };
    setGradeScale(updated);
  };

  const handleSave = async () => {
    if (!profile?.school_id || !profile?.tenant_id) {
      toast.error("School information not found");
      return;
    }

    try {
      // Delete existing scale and insert new one
      await supabase
        .from('grade_scale_settings')
        .delete()
        .eq('school_id', profile.school_id);

      const { error } = await supabase
        .from('grade_scale_settings')
        .insert(
          gradeScale.map(item => ({
            school_id: profile.school_id as string,
            tenant_id: profile.tenant_id,
            grade: item.grade,
            min_score: item.minScore,
            max_score: item.maxScore,
            points: item.points,
            description: item.description,
            is_active: true,
          }))
        );

      if (error) throw error;
      
      toast.success("Grade scale saved successfully");
    } catch (error) {
      import('@/lib/production-logger').then(({ prodConsole }) => {
        prodConsole.error('Failed to save grade scale:', error);
      });
      toast.error("Failed to save grade scale");
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Grading Scale Configuration</CardTitle>
            <CardDescription>
              Configure the grading scale used for assessments
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={addGrade}>
              <AddIcon className="h-4 w-4 mr-2" />
              Add Grade
            </Button>
            <Button onClick={handleSave}>
              <SaveIcon className="h-4 w-4 mr-2" />
              Save Changes
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Grade</TableHead>
              <TableHead>Min Score (%)</TableHead>
              <TableHead>Max Score (%)</TableHead>
              <TableHead>Points</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="w-[100px]">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {gradeScale.map((item, index) => (
              <TableRow key={item.id}>
                <TableCell>
                  <Input
                    value={item.grade}
                    onChange={(e) => updateGrade(index, "grade", e.target.value)}
                    className="w-20"
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    value={item.minScore}
                    onChange={(e) =>
                      updateGrade(index, "minScore", Number(e.target.value))
                    }
                    className="w-24"
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    value={item.maxScore}
                    onChange={(e) =>
                      updateGrade(index, "maxScore", Number(e.target.value))
                    }
                    className="w-24"
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    value={item.points}
                    onChange={(e) =>
                      updateGrade(index, "points", Number(e.target.value))
                    }
                    className="w-20"
                  />
                </TableCell>
                <TableCell>
                  <Input
                    value={item.description}
                    onChange={(e) =>
                      updateGrade(index, "description", e.target.value)
                    }
                  />
                </TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeGrade(index)}
                  >
                    <DeleteIcon className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <div className="mt-6 p-4 bg-muted rounded-lg">
          <h4 className="font-medium mb-2">Preview</h4>
          <div className="grid grid-cols-4 gap-2">
            {gradeScale.map((item, index) => (
              <div
                key={item.id}
                className="p-2 bg-background rounded text-center border"
              >
                <div className="font-bold">{item.grade}</div>
                <div className="text-xs text-muted-foreground">
                  {item.minScore}-{item.maxScore}%
                </div>
                <div className="text-xs">{item.points} pts</div>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
