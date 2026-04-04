import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import WarningIcon from "@mui/icons-material/Warning";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Box } from "@mui/material";
import type { GenerationResult } from "@/lib/timetable-generator";

interface TimetableGenerationResultsProps {
  result: GenerationResult;
}

export function TimetableGenerationResults({ result }: TimetableGenerationResultsProps) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Generation Results</Box>

      {result.success ? (
        <Alert>
          <CheckCircleIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Successfully generated timetable with {result.assignments.length} assignments.
            Utilization: {result.statistics.utilizationRate.toFixed(1)}%
          </AlertDescription>
        </Alert>
      ) : (
        <Alert variant="destructive">
          <ErrorIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            Generation completed with {result.conflicts.length} conflicts
          </AlertDescription>
        </Alert>
      )}

      {result.conflicts && result.conflicts.length > 0 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label sx={{ color: 'error.main' }}>Conflicts:</Label>
          <ScrollArea sx={{ height: 128, border: 1, borderColor: 'divider', borderRadius: 1, p: 1.5 }}>
            {result.conflicts.map((conflict, index) => (
              <Box key={`${index}-${conflict.substring(0, 10)}`} sx={{ fontSize: '0.875rem', color: 'error.main', mb: 1, display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                <ErrorIcon sx={{ height: 16, width: 16, mt: 0.25, flexShrink: 0 }} />
                {conflict}
              </Box>
            ))}
          </ScrollArea>
        </Box>
      )}

      {result.warnings && result.warnings.length > 0 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label sx={{ color: 'warning.main' }}>Warnings:</Label>
          <ScrollArea sx={{ height: 128, border: 1, borderColor: 'divider', borderRadius: 1, p: 1.5 }}>
            {result.warnings.map((warning: string, index: number) => (
              <Box key={`${index}-${warning.substring(0, 10)}`} sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 1, display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                <WarningIcon sx={{ height: 16, width: 16, mt: 0.25, flexShrink: 0 }} />
                {warning}
              </Box>
            ))}
          </ScrollArea>
        </Box>
      )}

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Badge variant="outline">
          Total Slots: {result.statistics.totalSlots}
        </Badge>
        <Badge variant="outline">
          Assigned: {result.statistics.assignedSlots}
        </Badge>
        <Badge variant="outline">
          Utilization: {result.statistics.utilizationRate.toFixed(1)}%
        </Badge>
      </Box>
    </Box>
  );
}
