import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Activity, CreditCard, GraduationCap, CalendarCheck, FileText, CheckCircle2, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useStudentActivities } from "@/hooks/useStudents";
import type { ActivityItem } from "@/hooks/useStudents";

interface StudentActivityLogProps {
  studentId: string;
}

export function StudentActivityLog({ studentId }: StudentActivityLogProps) {
  // Use the new hook for data fetching
  const { data: activities, isLoading } = useStudentActivities(studentId);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg font-medium">Activity Log</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex justify-center p-4">
            <span className="loading loading-spinner loading-md"></span>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Helper to determine icon based on activity type
  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'grade':
        return <GraduationCap className="h-4 w-4 text-primary" />;
      case 'payment':
        return <CreditCard className="h-4 w-4 text-green-500" />;
      case 'attendance':
        return <CalendarCheck className="h-4 w-4 text-blue-500" />;
      case 'assignment':
        return <FileText className="h-4 w-4 text-orange-500" />;
      case 'status_change':
        return <CheckCircle2 className="h-4 w-4 text-purple-500" />;
      default:
        return <Activity className="h-4 w-4 text-gray-500" />;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg font-medium flex items-center gap-2">
          <Activity className="h-5 w-5" />
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[400px] w-full pr-4">
          <div className="space-y-4">
            {activities?.length === 0 ? (
              <p className="text-center text-muted-foreground py-4">No recent activity found.</p>
            ) : (
              activities?.map((activity: ActivityItem) => (
                <div key={activity.id} className="flex items-start gap-3 pb-3 border-b last:border-0 last:pb-0">
                  <div className="mt-1 bg-muted p-2 rounded-full">
                    {getActivityIcon(activity.type)}
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="text-sm font-medium leading-none">
                      {activity.description}
                    </p>
                    <div className="flex items-center text-xs text-muted-foreground gap-2">
                       <Clock className="h-3 w-3" />
                       {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
                    </div>
                    {activity.score && (
                       <p className="text-xs font-medium text-primary">Score: {activity.score}</p>
                    )}
                    {activity.amount && (
                       <p className="text-xs font-medium text-green-600">Amount: {activity.amount}</p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
