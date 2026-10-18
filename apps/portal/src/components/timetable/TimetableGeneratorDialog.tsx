import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import { useTerms } from "@/hooks/useAcademicData";
import { generateTimetable, saveTimetableToDatabase, type GenerationConfig, type GenerationResult } from "@/lib/timetable-generator";
import { fetchActiveTimetable } from "@/lib/api/scheduling";
import { Box } from "@mui/material";
import { TimetableConfigForm, type TimetableConfig } from "./TimetableConfigForm";
import { TimetableGenerationResults } from "./TimetableGenerationResults";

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

  const [config, setConfig] = useState<TimetableConfig>({
    termId: "",
    startTime: "08:00",
    endTime: "15:30",
    periodDuration: 45,
    lunchStart: "12:00",
    lunchDuration: 45,
    breakStart: "10:30",
    breakDuration: 15,
    daysOfWeek: [1, 2, 3, 4, 5],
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
      const selectedTerm = terms?.find((term) => term.id === config.termId);
      const generationConfig: GenerationConfig = {
        academicYearId: selectedTerm?.academic_year_id ?? "",
        termId: config.termId,
        schoolId: profile.school_id,
        startTime: config.startTime,
        endTime: config.endTime,
        periodDuration: config.periodDuration,
        breakTime: [{ start: config.breakStart, duration: config.breakDuration }],
        lunchTime: { start: config.lunchStart, duration: config.lunchDuration },
        daysOfWeek: config.daysOfWeek,
        subjectHoursPerWeek: {},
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
      const target = await fetchActiveTimetable();
      if (!target) {
        throw new Error("Activate a timetable before saving generated entries");
      }
      if (target.term_id !== config.termId) {
        throw new Error("The active timetable does not belong to the selected term");
      }
      const result = await saveTimetableToDatabase(
        generationResult.assignments,
        target.id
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
            <TimetableConfigForm config={config} setConfig={setConfig} terms={terms} />

            {generationResult && (
              <TimetableGenerationResults result={generationResult} />
            )}
          </Box>
        </ScrollArea>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {!generationResult ? (
            <Button onClick={() => { void handleGenerate(); }} disabled={isGenerating || !config.termId}>
              {isGenerating && <CircularProgress size={16} sx={{ mr: 1 }} />}
              Generate Timetable
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => { void handleGenerate(); }} disabled={isGenerating}>
                Regenerate
              </Button>
              <Button onClick={() => { void handleSave(); }} disabled={!generationResult.success}>
                Save Timetable
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
