import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar, Plus } from "lucide-react";

const ExamTimetable = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Exam Timetable</h1>
          <p className="text-muted-foreground">
            Create and manage exam schedules with clash detection
          </p>
        </div>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Add Exam
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Exam Schedule
          </CardTitle>
          <CardDescription>Manage exam dates and milestones</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Create schedules with automatic clash detection support
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default ExamTimetable;
