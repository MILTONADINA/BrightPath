import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar, BarChart3 } from "lucide-react";

const StudentAttendance = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">My Attendance</h1>
        <p className="text-muted-foreground">
          View your personal attendance history
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Attendance Calendar
            </CardTitle>
            <CardDescription>Daily attendance record</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              View your presence and absence history
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Term Summary
            </CardTitle>
            <CardDescription>Attendance statistics</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">95%</p>
            <p className="text-sm text-muted-foreground">Attendance rate this term</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default StudentAttendance;
