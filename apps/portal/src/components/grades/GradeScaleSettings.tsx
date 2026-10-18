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
import { useAuth } from "@/contexts/AuthContext";
import { saveGradeScaleSettings } from "@/lib/api/grades";
import { Box } from "@mui/material";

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
      await saveGradeScaleSettings(
        gradeScale.map(item => ({
          grade: item.grade,
          min_score: item.minScore,
          max_score: item.maxScore,
          points: item.points,
          description: item.description,
          is_active: true,
        }))
      );

      toast.success("Grade scale saved successfully");
    } catch (error) {
      await import('@/lib/production-logger').then(({ prodConsole }) => {
        prodConsole.error('Failed to save grade scale:', error);
      });
      toast.error("Failed to save grade scale");
    }
  };

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <CardTitle>Grading Scale Configuration</CardTitle>
            <CardDescription>
              Configure the grading scale used for assessments
            </CardDescription>
          </div>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button variant="outline" onClick={addGrade}>
              <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Add Grade
            </Button>
            <Button onClick={() => { void handleSave(); /* handleSave catches its own errors */ }}>
              <SaveIcon sx={{ height: 16, width: 16, mr: 1 }} />
              Save Changes
            </Button>
          </Box>
        </Box>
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
              <TableHead sx={{ width: '100px' }}>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {gradeScale.map((item, index) => (
              <TableRow key={item.id}>
                <TableCell>
                  <Input
                    value={item.grade}
                    onChange={(e) => updateGrade(index, "grade", e.target.value)}
                    sx={{ width: 80 }}
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    value={item.minScore}
                    onChange={(e) =>
                      updateGrade(index, "minScore", Number(e.target.value))
                    }
                    sx={{ width: 96 }}
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    value={item.maxScore}
                    onChange={(e) =>
                      updateGrade(index, "maxScore", Number(e.target.value))
                    }
                    sx={{ width: 96 }}
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    value={item.points}
                    onChange={(e) =>
                      updateGrade(index, "points", Number(e.target.value))
                    }
                    sx={{ width: 80 }}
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
                    aria-label={`Delete grade ${item.grade || index + 1}`}
                  >
                    <DeleteIcon sx={{ height: 16, width: 16 }} />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <Box sx={{ mt: 3, p: 2, bgcolor: 'grey.100', borderRadius: 2 }}>
          <Box component="h4" sx={{ fontWeight: 500, mb: 1 }}>Preview</Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1 }}>
            {gradeScale.map((item, _index) => (
              <Box
                key={item.id}
                sx={{ p: 1, bgcolor: 'background.default', borderRadius: 1, textAlign: 'center', border: 1, borderColor: 'divider' }}
              >
                <Box sx={{ fontWeight: 700 }}>{item.grade}</Box>
                <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  {item.minScore}-{item.maxScore}%
                </Box>
                <Box sx={{ fontSize: '0.75rem' }}>{item.points} pts</Box>
              </Box>
            ))}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
