import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "lucide-react";

const ChildAttendance = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">My Child's Attendance</h1>
        <p className="text-muted-foreground">
          View attendance history and notes
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Attendance Calendar
          </CardTitle>
          <CardDescription>Presence, absence, and notes</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Calendar view of your child's attendance with any provided notes
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default ChildAttendance;
