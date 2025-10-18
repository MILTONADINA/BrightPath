import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Bell, MessageSquare } from "lucide-react";

const StudentAnnouncements = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Announcements & Messages</h1>
        <p className="text-muted-foreground">
          School announcements and limited replies
        </p>
      </div>

      <div className="grid gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5" />
              School Announcements
            </CardTitle>
            <CardDescription>Important notices and updates</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="p-4 border rounded-lg">
                <h3 className="font-semibold">Exam Timetable Released</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  The final exam timetable for Term 3 has been published...
                </p>
                <p className="text-xs text-muted-foreground mt-2">2 hours ago</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              Messages
            </CardTitle>
            <CardDescription>Limited replies if enabled</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              View messages from teachers and school administration
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default StudentAnnouncements;
