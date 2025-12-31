import { useState } from "react";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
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
import { useClassSections } from "@/hooks/useAcademicData";
import { useNavigate } from "react-router-dom";
import type { ClassSectionWithProgram } from "@/types/database";
import { toast } from "sonner";

export function MarkAttendanceTab() {
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [sessionType, setSessionType] = useState<string>("daily");

  const { data: classSections } = useClassSections();
  const navigate = useNavigate();

  const handleStartAttendance = () => {
    if (!selectedClass) {
      toast.error("Please select a class");
      return;
    }

    navigate(
      `/attendance/mark/${selectedClass}?date=${selectedDate}&type=${sessionType}`
    );
  };

  return (
    <Card>
      <CardHeader className="p-6 sm:p-5 md:p-6">
        <CardTitle className="text-2xl sm:text-xl md:text-lg">Mark Attendance</CardTitle>
        <CardDescription className="text-lg sm:text-base md:text-sm mt-2 sm:mt-1">
          Select a class and date to begin marking attendance
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6 sm:space-y-5 p-6 sm:p-5 md:p-6">
        <div className="grid md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label htmlFor="class">Class *</Label>
            <Select value={selectedClass} onValueChange={setSelectedClass}>
              <SelectTrigger id="class">
                <SelectValue placeholder="Select class" />
              </SelectTrigger>
              <SelectContent>
                {classSections?.map((section: ClassSectionWithProgram) => (
                  <SelectItem key={section.id} value={section.id}>
                    {section.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="date">Date *</Label>
            <div className="relative">
              <input
                id="date"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="Attendance date"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="type">Session Type</Label>
            <Select value={sessionType} onValueChange={setSessionType}>
              <SelectTrigger id="type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily Register</SelectItem>
                <SelectItem value="lesson">Lesson/Period</SelectItem>
                <SelectItem value="event">Event</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Button onClick={handleStartAttendance} size="lg" className="w-full md:w-auto">
          <CalendarTodayIcon className="mr-2 h-4 w-4" />
          Start Attendance
        </Button>

        {!classSections || classSections.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground border-2 border-dashed rounded-lg">
            <p>No classes found. Create classes in Academic Setup first.</p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
