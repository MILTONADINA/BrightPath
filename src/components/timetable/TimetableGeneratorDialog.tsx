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
      <DialogContent className="max-w-3xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle>Auto-Generate Timetable</DialogTitle>
          <DialogDescription>
            Configure parameters and let the system automatically generate an optimized timetable
            based on constraints and preferences.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh] pr-4">
          <div className="space-y-6 py-4">
            {/* Basic Configuration */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Basic Settings</h3>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="term">Academic Term *</Label>
                  <Select value={config.termId} onValueChange={(value) => setConfig({ ...config, termId: value })}>
                    <SelectTrigger id="term" className="bg-background">
                      <SelectValue placeholder="Select term" />
                    </SelectTrigger>
                    <SelectContent className="bg-popover z-50">
                      {terms?.map((term) => (
                        <SelectItem key={term.id} value={term.id}>
                          {term.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="periodDuration">Period Duration (minutes)</Label>
                  <Input
                    id="periodDuration"
                    type="number"
                    min="30"
                    max="90"
                    value={config.periodDuration}
                    onChange={(e) => setConfig({ ...config, periodDuration: parseInt(e.target.value) })}
                  />
                </div>
              </div>
            </div>

            {/* School Day Times */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">School Day Schedule</h3>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startTime">Start Time</Label>
                  <Input
                    id="startTime"
                    type="time"
                    value={config.startTime}
                    onChange={(e) => setConfig({ ...config, startTime: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="endTime">End Time</Label>
                  <Input
                    id="endTime"
                    type="time"
                    value={config.endTime}
                    onChange={(e) => setConfig({ ...config, endTime: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="breakStart">Morning Break</Label>
                  <Input
                    id="breakStart"
                    type="time"
                    value={config.breakStart}
                    onChange={(e) => setConfig({ ...config, breakStart: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="breakDuration">Break Duration (min)</Label>
                  <Input
                    id="breakDuration"
                    type="number"
                    min="10"
                    max="30"
                    value={config.breakDuration}
                    onChange={(e) => setConfig({ ...config, breakDuration: parseInt(e.target.value) })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="lunchStart">Lunch Time</Label>
                  <Input
                    id="lunchStart"
                    type="time"
                    value={config.lunchStart}
                    onChange={(e) => setConfig({ ...config, lunchStart: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="lunchDuration">Lunch Duration (min)</Label>
                  <Input
                    id="lunchDuration"
                    type="number"
                    min="30"
                    max="90"
                    value={config.lunchDuration}
                    onChange={(e) => setConfig({ ...config, lunchDuration: parseInt(e.target.value) })}
                  />
                </div>
              </div>
            </div>

            {/* Days of Week */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">School Days</h3>
              <div className="flex flex-wrap gap-4">
                {[
                  { value: 1, label: "Monday" },
                  { value: 2, label: "Tuesday" },
                  { value: 3, label: "Wednesday" },
                  { value: 4, label: "Thursday" },
                  { value: 5, label: "Friday" },
                  { value: 6, label: "Saturday" },
                ].map(({ value, label }) => (
                  <div key={value} className="flex items-center space-x-2">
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
                    <Label htmlFor={`day-${value}`} className="cursor-pointer">{label}</Label>
                  </div>
                ))}
              </div>
            </div>

            {/* Generation Result */}
            {generationResult && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Generation Results</h3>

                {generationResult.success ? (
                  <Alert>
                    <CheckCircleIcon className="h-4 w-4" />
                    <AlertDescription>
                      Successfully generated timetable with {generationResult.assignments.length} assignments.
                      Utilization: {generationResult.statistics.utilizationRate.toFixed(1)}%
                    </AlertDescription>
                  </Alert>
                ) : (
                  <Alert variant="destructive">
                    <ErrorIcon className="h-4 w-4" />
                    <AlertDescription>
                      Generation completed with {generationResult.conflicts.length} conflicts
                    </AlertDescription>
                  </Alert>
                )}

                {generationResult.conflicts && generationResult.conflicts.length > 0 && (
                  <div className="space-y-2">
                    <Label className="text-destructive">Conflicts:</Label>
                    <ScrollArea className="h-32 border rounded-md p-3">
                      {generationResult.conflicts.map((conflict, index) => (
                        <div key={`${index}-${conflict.substring(0, 10)}`} className="text-sm text-destructive mb-2 flex items-start gap-2">
                          <ErrorIcon className="h-4 w-4 mt-0.5 flex-shrink-0" />
                          {conflict}
                        </div>
                      ))}
                    </ScrollArea>
                  </div>
                )}

                {generationResult.warnings && generationResult.warnings.length > 0 && (
                  <div className="space-y-2">
                    <Label className="text-warning">Warnings:</Label>
                    <ScrollArea className="h-32 border rounded-md p-3">
                      {generationResult.warnings.map((warning: string, index: number) => (
                        <div key={`${index}-${warning.substring(0, 10)}`} className="text-sm text-muted-foreground mb-2 flex items-start gap-2">
                          <WarningIcon className="h-4 w-4 mt-0.5 flex-shrink-0" />
                          {warning}
                        </div>
                      ))}
                    </ScrollArea>
                  </div>
                )}

                <div className="flex items-center gap-4">
                  <Badge variant="outline">
                    Total Slots: {generationResult.statistics.totalSlots}
                  </Badge>
                  <Badge variant="outline">
                    Assigned: {generationResult.statistics.assignedSlots}
                  </Badge>
                  <Badge variant="outline">
                    Utilization: {generationResult.statistics.utilizationRate.toFixed(1)}%
                  </Badge>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {!generationResult ? (
            <Button onClick={handleGenerate} disabled={isGenerating || !config.termId}>
              {isGenerating && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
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
