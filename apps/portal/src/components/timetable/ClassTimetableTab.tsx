import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AutoFixHighIcon from "@mui/icons-material/AutoFixHigh";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import DescriptionIcon from "@mui/icons-material/Description";
import TableChartIcon from "@mui/icons-material/TableChart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useClassSections } from "@/hooks/useAcademicData";
import { useClassTimetable } from "@/hooks/useTimetable";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/useToast";
import { printTimetable, exportTimetableToExcel } from "@/lib/timetable-export";
import { exportTimetableToCSV } from "@/lib/timetable-csv";
import { useAuth } from "@/contexts/AuthContext";
import { TimetableGeneratorDialog } from "./TimetableGeneratorDialog";
import { toExportSlots } from "./timetable-export-slots";
import { programLabel } from "@/components/shared/program-label";
import { DAYS_OF_WEEK } from "@/types/timetable";
import { Box } from "@mui/material";

export function ClassTimetableTab() {
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const { toast } = useToast();
  const { profile } = useAuth();

  const { data: classSections } = useClassSections();
  const { data: timetable, isLoading, refetch } = useClassTimetable(selectedClass);

  // Group slots by day
  const slotsByDay = timetable?.reduce((acc, slot) => {
    if (!acc[slot.day_of_week]) {
      acc[slot.day_of_week] = [];
    }
    acc[slot.day_of_week].push(slot);
    return acc;
  }, {} as Record<string, typeof timetable>);

  // Get unique time slots
  const timeSlots = Array.from(
    new Set(timetable?.map((s) => `${s.start_time}-${s.end_time}`))
  ).sort();

  const handlePrint = () => {
    if (!timetable || timetable.length === 0) {
      toast({
        title: "No timetable data",
        description: "Please add timetable slots before printing",
        variant: "destructive",
      });
      return;
    }

    const className = classSections?.find((c) => c.id === selectedClass)?.name || "Class";

    try {
      printTimetable(toExportSlots(timetable), className, profile?.school_id ? "School Timetable" : undefined);
      toast({
        title: "Preparing to print",
        description: "A new window will open with the printable timetable",
      });
    } catch (error) {
      toast({
        title: "Print failed",
        description: error instanceof Error ? error.message : "Failed to open print window",
        variant: "destructive",
      });
    }
  };

  const handleExportExcel = async () => {
    if (!timetable || timetable.length === 0) {
      toast({
        title: "No timetable data",
        description: "Please add timetable slots before exporting",
        variant: "destructive",
      });
      return;
    }

    const className = classSections?.find((c) => c.id === selectedClass)?.name || "Class";

    try {
      await exportTimetableToExcel(toExportSlots(timetable), className);
      toast({
        title: "Export successful",
        description: "Timetable has been exported to Excel",
      });
    } catch (error) {
      toast({
        title: "Export failed",
        description: error instanceof Error ? error.message : "Failed to export timetable",
        variant: "destructive",
      });
    }
  };

  const handleExportCSV = () => {
    if (!timetable || timetable.length === 0) {
      toast({
        title: "No timetable data",
        description: "Please add timetable slots before exporting",
        variant: "destructive",
      });
      return;
    }

    const className = classSections?.find((c) => c.id === selectedClass)?.name || "Class";

    try {
      exportTimetableToCSV(timetable, className);
      toast({
        title: "CSV Export successful",
        description: "Timetable has been exported to CSV format",
      });
    } catch (error) {
      toast({
        title: "CSV Export failed",
        description: error instanceof Error ? error.message : "Failed to export timetable",
        variant: "destructive",
      });
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Class Selector */}
      <Card>
        <CardHeader>
          <CardTitle>View Class Timetable</CardTitle>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="class-select">Select Class</Label>
              <Select value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger id="class-select" sx={{ width: { md: '400px' } }}>
                  <SelectValue placeholder="Choose a class" />
                </SelectTrigger>
                <SelectContent>
                  {classSections?.map((section) => (
                    <SelectItem key={section.id} value={section.id}>
                      {section.name} {programLabel(section.programs) && `(${programLabel(section.programs)})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Button
                variant="default"
                onClick={() => setGeneratorOpen(true)}
              >
                <AutoFixHighIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Auto-Generate Timetable
              </Button>
              <Button
                variant="outline"
                onClick={handlePrint}
                disabled={!selectedClass || !timetable || timetable.length === 0}
              >
                <AccessTimeIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Print Timetable
              </Button>
              <Button
                variant="outline"
                onClick={() => { void handleExportExcel(); }}
                disabled={!selectedClass || !timetable || timetable.length === 0}
              >
                <TableChartIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Export Excel
              </Button>
              <Button
                variant="outline"
                onClick={handleExportCSV}
                disabled={!selectedClass || !timetable || timetable.length === 0}
              >
                <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Export CSV
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Timetable Grid */}
      {selectedClass && (
        <Card>
          <CardHeader>
            <CardTitle>
              Weekly Schedule - {classSections?.find((c) => c.id === selectedClass)?.name}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div>Loading timetable...</div>
            ) : !timetable || timetable.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 6, borderRadius: 2, border: 2, borderStyle: 'dashed', borderColor: 'divider' }}>
                <CalendarTodayIcon sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }} />
                <Box component="p" sx={{ color: 'text.secondary' }}>
                  No timetable set for this class. Add slots in the "Manage Slots" tab.
                </Box>
              </Box>
            ) : (
              <Box sx={{ overflowX: 'auto' }}>
                <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <Box component="th" sx={{ border: 1, borderColor: 'divider', p: 1, bgcolor: 'grey.100', fontWeight: 500, textAlign: 'left', minWidth: '120px' }}>
                        Time
                      </Box>
                      {DAYS_OF_WEEK.map((day) => (
                        <Box component="th" key={day.value} sx={{ border: 1, borderColor: 'divider', p: 1, bgcolor: 'grey.100', fontWeight: 500 }}>
                          {day.label}
                        </Box>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {timeSlots.map((timeSlot) => {
                      const [start, end] = timeSlot.split("-");
                      return (
                        <tr key={timeSlot}>
                          <Box component="td" sx={{ border: 1, borderColor: 'divider', p: 1, fontSize: '0.875rem', color: 'text.secondary', fontWeight: 500 }}>
                            {start} - {end}
                          </Box>
                          {DAYS_OF_WEEK.map((day) => {
                            const slot = slotsByDay?.[day.value]?.find(
                              (s) => s.start_time === start && s.end_time === end
                            );

                            return (
                              <Box component="td" key={day.value} sx={{ border: 1, borderColor: 'divider', p: 1 }}>
                                {slot ? (
                                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                    <Box sx={{ fontWeight: 500, fontSize: '0.875rem' }}>
                                      {slot.subjects?.name || "N/A"}
                                    </Box>
                                    <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                      Teacher: {slot.teacher_id != null ? "Assigned" : "No teacher"}
                                    </Box>
                                    {slot.room && (
                                      <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                        Room: {slot.room}
                                      </Box>
                                    )}
                                  </Box>
                                ) : (
                                  <Box sx={{ textAlign: 'center', color: 'text.secondary', fontSize: '0.875rem' }}>
                                    -
                                  </Box>
                                )}
                              </Box>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </Box>
              </Box>
            )}
          </CardContent>
        </Card>
      )}

      {!selectedClass && (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <CalendarTodayIcon sx={{ height: 48, width: 48, color: 'text.secondary', mx: 'auto', mb: 2 }} />
            <Box component="p" sx={{ color: 'text.secondary' }}>
              Select a class to view its weekly timetable
            </Box>
          </CardContent>
        </Card>
      )}

      <TimetableGeneratorDialog
        open={generatorOpen}
        onOpenChange={setGeneratorOpen}
        onGenerated={() => {
          void refetch(); // void: react-query refetch does not reject by default
          toast({
            title: "Timetable generated",
            description: "The timetable has been generated and saved successfully",
          });
        }}
      />
    </Box>
  );
}
