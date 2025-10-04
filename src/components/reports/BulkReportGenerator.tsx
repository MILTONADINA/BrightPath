import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useClassSections, useTerms } from "@/hooks/useAcademicData";
import { usePDFGeneration } from "@/hooks/usePDFGeneration";
import { FileText, Download, Loader2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { ClassSection, AcademicYear } from "@/types/common";

export function BulkReportGenerator() {
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [selectedTerm, setSelectedTerm] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [includeGrades, setIncludeGrades] = useState(true);
  const [includeAttendance, setIncludeAttendance] = useState(true);
  const [includeComments, setIncludeComments] = useState(true);

  const { data: classes } = useClassSections();
  const { data: terms } = useTerms();
  const { generateBulkReportCards } = usePDFGeneration();

  const handleGenerate = async () => {
    if (!selectedClass || !selectedTerm) return;

    setIsGenerating(true);
    await generateBulkReportCards(selectedClass, selectedTerm);
    setIsGenerating(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileText className="h-5 w-5" />
          Bulk Report Card Generator
        </CardTitle>
        <CardDescription>
          Generate report cards for an entire class at once
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="class">Select Class</Label>
            <Select value={selectedClass} onValueChange={setSelectedClass}>
              <SelectTrigger id="class">
                <SelectValue placeholder="Choose a class" />
              </SelectTrigger>
              <SelectContent>
                {classes?.map((cls: ClassSection) => (
                  <SelectItem key={cls.id} value={cls.id}>
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="term">Select Term</Label>
            <Select value={selectedTerm} onValueChange={setSelectedTerm}>
              <SelectTrigger id="term">
                <SelectValue placeholder="Choose a term" />
              </SelectTrigger>
              <SelectContent>
                {terms?.map((term) => (
                  <SelectItem key={term.id} value={term.id}>
                    {term.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-3">
          <Label>Include in Reports</Label>
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="grades"
                checked={includeGrades}
                onCheckedChange={(checked) => setIncludeGrades(checked as boolean)}
              />
              <label htmlFor="grades" className="text-sm cursor-pointer">
                Grades and Performance
              </label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="attendance"
                checked={includeAttendance}
                onCheckedChange={(checked) => setIncludeAttendance(checked as boolean)}
              />
              <label htmlFor="attendance" className="text-sm cursor-pointer">
                Attendance Records
              </label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="comments"
                checked={includeComments}
                onCheckedChange={(checked) => setIncludeComments(checked as boolean)}
              />
              <label htmlFor="comments" className="text-sm cursor-pointer">
                Teacher Comments
              </label>
            </div>
          </div>
        </div>

        <Button
          onClick={handleGenerate}
          disabled={!selectedClass || !selectedTerm || isGenerating}
          className="w-full"
          size="lg"
        >
          {isGenerating ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Generating Reports...
            </>
          ) : (
            <>
              <Download className="mr-2 h-4 w-4" />
              Generate All Report Cards
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}