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
import Box from "@mui/material/Box";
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Timetable Generator" description="Generate and validate school timetables" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Tool</CardTitle>
            <ScheduleIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Generator</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Mode</CardTitle>
            <AutoFixHighIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>Automatic</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Validation</CardTitle>
            {validationResult?.valid ? <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} /> : <WarningIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />}
          </CardHeader>
          <CardContent>
            {validationResult ? (
              <Badge className={validationResult.valid ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}>
                {validationResult.valid ? "Valid" : `${validationResult.conflicts.length} conflicts`}
              </Badge>
            ) : (<Box sx={{ color: 'text.secondary' }}>Not checked</Box>)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
            <ScheduleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{generateTimetable.isSuccess ? "Generated" : "Ready"}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Generator Controls</CardTitle><CardDescription>Enter timetable ID to generate or validate</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Timetable ID</Label>
            <Input placeholder="Enter timetable ID" value={timetableId} onChange={(e) => setTimetableId(e.target.value)} sx={{ maxWidth: 'md' }} />
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button onClick={handleGenerate} disabled={generateTimetable.isPending || !timetableId}>
              {generateTimetable.isPending ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <AutoFixHighIcon sx={{ height: 16, width: 16, mr: 1 }} />}
              Generate Timetable
            </Button>
            <Button variant="outline" onClick={handleValidate} disabled={validateTimetable.isPending || !timetableId}>
              {validateTimetable.isPending ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <CheckCircleIcon sx={{ height: 16, width: 16, mr: 1 }} />}
              Validate
            </Button>
          </Box>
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
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'green.600' }}><CheckCircleIcon sx={{ height: 20, width: 20 }} /> Timetable is valid</Box>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {validationResult.conflicts.map((c, i) => (
                  <Box key={c} sx={{ display: 'flex', alignItems: 'center', gap: 1, color: 'red.600' }}><WarningIcon sx={{ height: 16, width: 16 }} /> {c}</Box>
                ))}
              </Box>
            )}
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
