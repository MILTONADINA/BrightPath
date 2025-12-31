import { useState } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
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
import { useToast } from "@/hooks/use-toast";
import { printTimetable, exportTimetableToExcel } from "@/lib/timetable-export";
import { exportTimetableToCSV } from "@/lib/timetable-csv";
import { useAuth } from "@/contexts/AuthContext";
import { TimetableGeneratorDialog } from "./TimetableGeneratorDialog";
import { DAYS_OF_WEEK } from "@/types/timetable";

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
      printTimetable(timetable, className, profile?.school_id ? "School Timetable" : undefined);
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

  const handleExportExcel = () => {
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
      exportTimetableToExcel(timetable, className);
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
    <div className="space-y-6">
      {/* Class Selector */}
      <Card>
        <CardHeader>
          <CardTitle>View Class Timetable</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="class-select">Select Class</Label>
              <Select value={selectedClass} onValueChange={setSelectedClass}>
                <SelectTrigger id="class-select" className="w-full md:w-[400px]">
                  <SelectValue placeholder="Choose a class" />
                </SelectTrigger>
                <SelectContent>
                  {classSections?.map((section) => (
                    <SelectItem key={section.id} value={section.id}>
                      {section.name} {section.programs?.name && `(${section.programs.name})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex gap-2 flex-wrap">
              <Button
                variant="default"
                onClick={() => setGeneratorOpen(true)}
              >
                <Wand2 className="mr-2 h-4 w-4" />
                Auto-Generate Timetable
              </Button>
              <Button
                variant="outline"
                onClick={handlePrint}
                disabled={!selectedClass || !timetable || timetable.length === 0}
              >
                <AccessTimeIcon className="mr-2 h-4 w-4" />
                Print Timetable
              </Button>
              <Button
                variant="outline"
                onClick={handleExportExcel}
                disabled={!selectedClass || !timetable || timetable.length === 0}
              >
                <TableChartIcon className="mr-2 h-4 w-4" />
                Export Excel
              </Button>
              <Button
                variant="outline"
                onClick={handleExportCSV}
                disabled={!selectedClass || !timetable || timetable.length === 0}
              >
                <DescriptionIcon className="mr-2 h-4 w-4" />
                Export CSV
              </Button>
            </div>
          </div>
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
              <div className="text-center py-12 border-2 border-dashed rounded-lg">
                <CalendarTodayIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">
                  No timetable set for this class. Add slots in the "Manage Slots" tab.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className="border p-2 bg-muted font-medium text-left min-w-[120px]">
                        Time
                      </th>
                      {DAYS_OF_WEEK.map((day) => (
                        <th key={day.value} className="border p-2 bg-muted font-medium">
                          {day.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {timeSlots.map((timeSlot) => {
                      const [start, end] = timeSlot.split("-");
                      return (
                        <tr key={timeSlot}>
                          <td className="border p-2 text-sm text-muted-foreground font-medium">
                            {start} - {end}
                          </td>
                          {DAYS_OF_WEEK.map((day) => {
                            const slot = slotsByDay?.[Number(day.value)]?.find(
                              (s) => s.start_time === start && s.end_time === end
                            );

                            return (
                              <td key={day.value} className="border p-2">
                                {slot ? (
                                  <div className="space-y-1">
                                    <div className="font-medium text-sm">
                                      {slot.courses?.name || "N/A"}
                                    </div>
                                    <div className="text-xs text-muted-foreground">
                                      Teacher: {slot.teacher_id != null ? "Assigned" : "No teacher"}
                                    </div>
                                    {slot.room && (
                                      <div className="text-xs text-muted-foreground">
                                        Room: {slot.room}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <div className="text-center text-muted-foreground text-sm">
                                    -
                                  </div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!selectedClass && (
        <Card>
          <CardContent className="py-12 text-center">
            <CalendarTodayIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">
              Select a class to view its weekly timetable
            </p>
          </CardContent>
        </Card>
      )}

      <TimetableGeneratorDialog
        open={generatorOpen}
        onOpenChange={setGeneratorOpen}
        onGenerated={() => {
          refetch();
          toast({
            title: "Timetable generated",
            description: "The timetable has been generated and saved successfully",
          });
        }}
      />
    </div>
  );
}
