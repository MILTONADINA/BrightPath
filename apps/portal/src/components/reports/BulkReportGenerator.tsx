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
import { useGenerateBulkReportCards } from "@/hooks/useReportCards";
import { downloadBulkReportFiles } from "@/hooks/bulk-report-delivery";
import { FeatureGate } from "@/components/ui/FeatureGate";
import { Box } from "@mui/material";
import { ReportDatasetState } from "./ReportDatasetState";

export function BulkReportGenerator() {
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [selectedTerm, setSelectedTerm] = useState<string>("");
  const classesQuery = useClassSections();
  const termsQuery = useTerms();
  const classes = classesQuery.data ?? [];
  const terms = termsQuery.data ?? [];
  const generateBulk = useGenerateBulkReportCards();

  const handleGenerate = () => {
    if (!selectedClass || !selectedTerm) return;
    generateBulk.mutate({ classId: selectedClass, termId: selectedTerm });
  };
  const { deliveryResult } = generateBulk;
  const isGenerating = generateBulk.isPending;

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

        <Button
          onClick={handleGenerate}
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

        {deliveryResult && deliveryResult.files.length > 0 && (
          <Button variant="outline" onClick={() => downloadBulkReportFiles(deliveryResult)} sx={{ width: '100%' }}>
            Download {deliveryResult.files.length} report card{deliveryResult.files.length === 1 ? '' : 's'}
          </Button>
        )}
      </CardContent>
    </Card>
    </FeatureGate>
  );
}
