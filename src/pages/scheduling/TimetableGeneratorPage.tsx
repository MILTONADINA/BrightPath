/**
 * Timetable Generator Page
 * Generate and validate school timetables
 */

import ScheduleIcon from "@mui/icons-material/Schedule";
import AutoFixHighIcon from "@mui/icons-material/AutoFixHigh";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import WarningIcon from "@mui/icons-material/Warning";
import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useGenerateTimetable, useValidateTimetable } from "@/hooks/useTimetableGenerator";

import { ErrorState } from "@/components/shared/ErrorState";
import { useTranslation } from "react-i18next";
export default function TimetableGeneratorPage() {
  const { t } = useTranslation('pages');
  const [timetableId, setTimetableId] = useState("");
  const [validationResult, setValidationResult] = useState<{ valid: boolean; conflicts: string[] } | null>(null);

  const generateTimetable = useGenerateTimetable();
  const validateTimetable = useValidateTimetable();

  const handleGenerate = () => {
    if (!timetableId) return;
    generateTimetable.mutate({ 
      timetableId, 
      classAssignments: [] // Would normally come from UI inputs
    });
  };

  const handleValidate = () => {
    if (!timetableId) return;
    validateTimetable.mutate(timetableId, {
      onSuccess: (result) => setValidationResult(result)
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Timetable Generator" description="Generate and validate school timetables" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tool</CardTitle>
            <ScheduleIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">Generator</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Mode</CardTitle>
            <AutoFixHighIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">Automatic</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Validation</CardTitle>
            {validationResult?.valid ? <CheckCircleIcon className="h-4 w-4 text-green-500" /> : <WarningIcon className="h-4 w-4 text-yellow-500" />}
          </CardHeader>
          <CardContent>
            {validationResult ? (
              <Badge className={validationResult.valid ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>
                {validationResult.valid ? "Valid" : `${validationResult.conflicts.length} conflicts`}
              </Badge>
            ) : (<div className="text-muted-foreground">Not checked</div>)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            <ScheduleIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{generateTimetable.isSuccess ? "Generated" : "Ready"}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Generator Controls</CardTitle><CardDescription>Enter timetable ID to generate or validate</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Timetable ID</Label>
            <Input placeholder="Enter timetable ID" value={timetableId} onChange={(e) => setTimetableId(e.target.value)} className="max-w-md" />
          </div>
          <div className="flex gap-2">
            <Button onClick={handleGenerate} disabled={generateTimetable.isPending || !timetableId}>
              {generateTimetable.isPending ? <CircularProgress className="h-4 w-4 mr-2" /> : <AutoFixHighIcon className="h-4 w-4 mr-2" />}
              Generate Timetable
            </Button>
            <Button variant="outline" onClick={handleValidate} disabled={validateTimetable.isPending || !timetableId}>
              {validateTimetable.isPending ? <CircularProgress className="h-4 w-4 mr-2" /> : <CheckCircleIcon className="h-4 w-4 mr-2" />}
              Validate
            </Button>
          </div>
        </CardContent>
      </Card>

      {validationResult && (
        <Card>
          <CardHeader>
            <CardTitle>Validation Result</CardTitle>
            <CardDescription>{validationResult.valid ? "No conflicts found" : `${validationResult.conflicts.length} conflict(s) detected`}</CardDescription>
          </CardHeader>
          <CardContent>
            {validationResult.valid ? (
              <div className="flex items-center gap-2 text-green-600"><CheckCircleIcon className="h-5 w-5" /> Timetable is valid</div>
            ) : (
              <div className="space-y-2">
                {validationResult.conflicts.map((c, i) => (
                  <div key={c} className="flex items-center gap-2 text-red-600"><WarningIcon className="h-4 w-4" /> {c}</div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
