import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import WarningIcon from "@mui/icons-material/Warning";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/useToast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { useTerms } from "@/hooks/useAcademicData";
import { Badge } from "@/components/ui/badge";
import { generateTimetable, saveTimetableToDatabase, type GenerationConfig, type GenerationResult } from "@/lib/timetable-generator";
import { Box } from "@mui/material";

interface TimetableGeneratorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onGenerated?: () => void;
}

export function TimetableGeneratorDialog({
  open,
  onOpenChange,
  onGenerated,
}: TimetableGeneratorDialogProps) {
  const { toast } = useToast();
  const { profile } = useAuth();
  const { data: terms } = useTerms();

  const [isGenerating, setIsGenerating] = useState(false);
  const [generationResult, setGenerationResult] = useState<GenerationResult | null>(null);

  const [config, setConfig] = useState({
    termId: "",
    startTime: "08:00",
    endTime: "15:30",
    periodDuration: 45,
    lunchStart: "12:00",
    lunchDuration: 45,
    breakStart: "10:30",
    breakDuration: 15,
    daysOfWeek: [1, 2, 3, 4, 5], // Monday to Friday
  });

  const handleGenerate = async () => {
    if (!profile?.school_id || !config.termId) {
      toast({
        title: "Missing information",
        description: "Please select a term to generate timetable",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    setGenerationResult(null);

    try {
      const generationConfig: GenerationConfig = {
        academicYearId: "", // Get from term
        termId: config.termId,
        schoolId: profile.school_id,
        startTime: config.startTime,
        endTime: config.endTime,
        periodDuration: config.periodDuration,
        breakTime: [{ start: config.breakStart, duration: config.breakDuration }],
        lunchTime: { start: config.lunchStart, duration: config.lunchDuration },
        daysOfWeek: config.daysOfWeek,
        subjectHoursPerWeek: {}, // Will be populated from course requirements
        avoidEarlyMorning: [],
        avoidLateAfternoon: [],
        preferConsecutive: [],
      };

      const result = await generateTimetable(generationConfig);
      setGenerationResult(result);

      if (result.success) {
        toast({
          title: "Timetable generated successfully",
          description: `Generated ${result.assignments.length} class assignments`,
        });
      } else {
        toast({
          title: "Generation completed with conflicts",
          description: `${result.conflicts.length} conflicts found`,
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Generation failed",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!generationResult) return;

    try {
      const result = await saveTimetableToDatabase(
        generationResult.assignments,
        config.termId
      );

      if (result.success) {
        toast({
          title: "Timetable saved",
          description: "The generated timetable has been saved successfully",
        });
        onGenerated?.();
        onOpenChange(false);
      } else {
        toast({
          title: "Save failed",
          description: result.error,
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Save failed",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '3xl', maxHeight: '90vh' }}>
        <DialogHeader>
          <DialogTitle>Auto-Generate Timetable</DialogTitle>
          <DialogDescription>
            Configure parameters and let the system automatically generate an optimized timetable
            based on constraints and preferences.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea sx={{ maxHeight: '60vh', pr: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, py: 2 }}>
            {/* Basic Configuration */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Basic Settings</Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="term">Academic Term *</Label>
                  <Select value={config.termId} onValueChange={(value) => setConfig({ ...config, termId: value })}>
                    <SelectTrigger id="term" sx={{ bgcolor: 'background.default' }}>
                      <SelectValue placeholder="Select term" />
                    </SelectTrigger>
                    <SelectContent sx={{ zIndex: 50, bgcolor: 'background.paper' }}>
                      {terms?.map((term) => (
                        <SelectItem key={term.id} value={term.id}>
                          {term.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="periodDuration">Period Duration (minutes)</Label>
                  <Input
                    id="periodDuration"
                    type="number"
                    min="30"
                    max="90"
                    value={config.periodDuration}
                    onChange={(e) => setConfig({ ...config, periodDuration: parseInt(e.target.value) })}
                  />
                </Box>
              </Box>
            </Box>

            {/* School Day Times */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>School Day Schedule</Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="startTime">Start Time</Label>
                  <Input
                    id="startTime"
                    type="time"
                    value={config.startTime}
                    onChange={(e) => setConfig({ ...config, startTime: e.target.value })}
                  />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="endTime">End Time</Label>
                  <Input
                    id="endTime"
                    type="time"
                    value={config.endTime}
                    onChange={(e) => setConfig({ ...config, endTime: e.target.value })}
                  />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="breakStart">Morning Break</Label>
                  <Input
                    id="breakStart"
                    type="time"
                    value={config.breakStart}
                    onChange={(e) => setConfig({ ...config, breakStart: e.target.value })}
                  />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="breakDuration">Break Duration (min)</Label>
                  <Input
                    id="breakDuration"
                    type="number"
                    min="10"
                    max="30"
                    value={config.breakDuration}
                    onChange={(e) => setConfig({ ...config, breakDuration: parseInt(e.target.value) })}
                  />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="lunchStart">Lunch Time</Label>
                  <Input
                    id="lunchStart"
                    type="time"
                    value={config.lunchStart}
                    onChange={(e) => setConfig({ ...config, lunchStart: e.target.value })}
                  />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label htmlFor="lunchDuration">Lunch Duration (min)</Label>
                  <Input
                    id="lunchDuration"
                    type="number"
                    min="30"
                    max="90"
                    value={config.lunchDuration}
                    onChange={(e) => setConfig({ ...config, lunchDuration: parseInt(e.target.value) })}
                  />
                </Box>
              </Box>
            </Box>

            {/* Days of Week */}
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>School Days</Box>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                {[
                  { value: 1, label: "Monday" },
                  { value: 2, label: "Tuesday" },
                  { value: 3, label: "Wednesday" },
                  { value: 4, label: "Thursday" },
                  { value: 5, label: "Friday" },
                  { value: 6, label: "Saturday" },
                ].map(({ value, label }) => (
                  <Box key={value} sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
                    <Checkbox
                      id={`day-${value}`}
                      checked={config.daysOfWeek.includes(value)}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          setConfig({ ...config, daysOfWeek: [...config.daysOfWeek, value].sort() });
                        } else {
                          setConfig({ ...config, daysOfWeek: config.daysOfWeek.filter(d => d !== value) });
                        }
                      }}
                    />
                    <Label htmlFor={`day-${value}`} sx={{ cursor: 'pointer' }}>{label}</Label>
                  </Box>
                ))}
              </Box>
            </Box>

            {/* Generation Result */}
            {generationResult && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>Generation Results</Box>

                {generationResult.success ? (
                  <Alert>
                    <CheckCircleIcon sx={{ height: 16, width: 16 }} />
                    <AlertDescription>
                      Successfully generated timetable with {generationResult.assignments.length} assignments.
                      Utilization: {generationResult.statistics.utilizationRate.toFixed(1)}%
                    </AlertDescription>
                  </Alert>
                ) : (
                  <Alert variant="destructive">
                    <ErrorIcon sx={{ height: 16, width: 16 }} />
                    <AlertDescription>
                      Generation completed with {generationResult.conflicts.length} conflicts
                    </AlertDescription>
                  </Alert>
                )}

                {generationResult.conflicts && generationResult.conflicts.length > 0 && (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label sx={{ color: 'error.main' }}>Conflicts:</Label>
                    <ScrollArea sx={{ height: 128, border: 1, borderColor: 'divider', borderRadius: 1, p: 1.5 }}>
                      {generationResult.conflicts.map((conflict, index) => (
                        <Box key={`${index}-${conflict.substring(0, 10)}`} sx={{ fontSize: '0.875rem', color: 'error.main', mb: 1, display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                          <ErrorIcon sx={{ height: 16, width: 16, mt: 0.25, flexShrink: 0 }} />
                          {conflict}
                        </Box>
                      ))}
                    </ScrollArea>
                  </Box>
                )}

                {generationResult.warnings && generationResult.warnings.length > 0 && (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label sx={{ color: 'warning.main' }}>Warnings:</Label>
                    <ScrollArea sx={{ height: 128, border: 1, borderColor: 'divider', borderRadius: 1, p: 1.5 }}>
                      {generationResult.warnings.map((warning: string, index: number) => (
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
                    Total Slots: {generationResult.statistics.totalSlots}
                  </Badge>
                  <Badge variant="outline">
                    Assigned: {generationResult.statistics.assignedSlots}
                  </Badge>
                  <Badge variant="outline">
                    Utilization: {generationResult.statistics.utilizationRate.toFixed(1)}%
                  </Badge>
                </Box>
              </Box>
            )}
          </Box>
        </ScrollArea>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {!generationResult ? (
            <Button onClick={handleGenerate} disabled={isGenerating || !config.termId}>
              {isGenerating && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
              Generate Timetable
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={handleGenerate} disabled={isGenerating}>
                Regenerate
              </Button>
              <Button onClick={handleSave} disabled={!generationResult.success}>
                Save Timetable
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
