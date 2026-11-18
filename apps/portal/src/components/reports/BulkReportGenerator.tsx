import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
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
import { Checkbox } from "@/components/ui/checkbox";
import { FeatureGate } from "@/components/ui/FeatureGate";
import { Box } from "@mui/material";
import { ReportDatasetState } from "./ReportDatasetState";
import { prodConsole } from "@/lib/production-logger";
import { toast } from "sonner";

export function BulkReportGenerator() {
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [selectedTerm, setSelectedTerm] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [includeGrades, setIncludeGrades] = useState(true);
  const [includeAttendance, setIncludeAttendance] = useState(true);
  const [includeComments, setIncludeComments] = useState(true);

  const classesQuery = useClassSections();
  const termsQuery = useTerms();
  const classes = classesQuery.data ?? [];
  const terms = termsQuery.data ?? [];
  const { generateBulkReportCards } = usePDFGeneration();

  const handleGenerate = async () => {
    if (!selectedClass || !selectedTerm) return;

    setIsGenerating(true);
    try {
      await generateBulkReportCards(selectedClass, selectedTerm, {
        grades: includeGrades,
        attendance: includeAttendance,
        comments: includeComments,
      });
    } catch (error: unknown) {
      prodConsole.error("[BulkReportGenerator] Failed to generate report cards:", error);
      toast.error("Failed to generate report cards. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <FeatureGate featureKey="custom_reports">
      <Card>
      <CardHeader sx={{ p: { md: 3 } }}>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { md: '1.125rem' } }}>
          <DescriptionIcon sx={{ height: { md: 20 }, width: { md: 20 } }} />
          Bulk Report Card Generator
        </CardTitle>
        <CardDescription sx={{ fontSize: { md: '0.875rem' }, mt: { md: 0.5 } }}>
          Generate report cards for an entire class at once
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 }, p: { md: 3 } }}>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="class">Select Class</Label>
            <Select
              value={selectedClass}
              onValueChange={setSelectedClass}
              disabled={classesQuery.isLoading || Boolean(classesQuery.error) || classes.length === 0}
            >
              <SelectTrigger id="class">
                <SelectValue placeholder="Choose a class" />
              </SelectTrigger>
              <SelectContent>
                {classes.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id}>
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="term">Select Term</Label>
            <Select
              value={selectedTerm}
              onValueChange={setSelectedTerm}
              disabled={termsQuery.isLoading || Boolean(termsQuery.error) || terms.length === 0}
            >
              <SelectTrigger id="term">
                <SelectValue placeholder="Choose a term" />
              </SelectTrigger>
              <SelectContent>
                {terms.map((term) => (
                  <SelectItem key={term.id} value={term.id}>
                    {term.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </Box>

        <ReportDatasetState
          isLoading={classesQuery.isLoading || termsQuery.isLoading}
          error={classesQuery.error || termsQuery.error}
          isEmpty={
            classesQuery.isSuccess && termsQuery.isSuccess &&
            (classes.length === 0 || terms.length === 0)
          }
          loadingLabel="Loading bulk report selectors…"
          errorTitle={classesQuery.error ? "Class sections unavailable" : "Terms unavailable"}
          errorMessage={classesQuery.error
            ? "Classes could not be loaded for bulk reports."
            : "Terms could not be loaded for bulk reports."}
          emptyMessage={classes.length === 0
            ? "No class sections are available for bulk reports."
            : "No terms are available for bulk reports."}
          onRetry={() => {
            void (classesQuery.error ? classesQuery.refetch() : termsQuery.refetch());
          }}
        />

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Label>Include in Reports</Label>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
              <Checkbox
                id="grades"
                checked={includeGrades}
                onCheckedChange={(checked) => setIncludeGrades(checked === true)}
              />
              <Box component="label" htmlFor="grades" sx={{ fontSize: '0.875rem', cursor: 'pointer' }}>
                Grades and Performance
              </Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
              <Checkbox
                id="attendance"
                checked={includeAttendance}
                onCheckedChange={(checked) => setIncludeAttendance(checked === true)}
              />
              <Box component="label" htmlFor="attendance" sx={{ fontSize: '0.875rem', cursor: 'pointer' }}>
                Attendance Records
              </Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
              <Checkbox
                id="comments"
                checked={includeComments}
                onCheckedChange={(checked) => setIncludeComments(checked === true)}
              />
              <Box component="label" htmlFor="comments" sx={{ fontSize: '0.875rem', cursor: 'pointer' }}>
                Teacher Comments
              </Box>
            </Box>
          </Box>
        </Box>

        <Button
          onClick={() => { void handleGenerate(); }}
          disabled={
            !selectedClass || !selectedTerm || isGenerating ||
            Boolean(classesQuery.error) || Boolean(termsQuery.error)
          }
          sx={{ width: '100%' }}
          size="lg"
        >
          {isGenerating ? (
            <>
              <CircularProgress size={16} sx={{ mr: 1 }} />
              Generating Reports...
            </>
          ) : (
            <>
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Generate All Report Cards
            </>
          )}
        </Button>
      </CardContent>
    </Card>
    </FeatureGate>
  );
}
