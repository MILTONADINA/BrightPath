import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Activity, BookOpen, CreditCard, UserCheck, MessageSquare } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";

interface StudentActivityLogProps {
  studentId: string;
}

interface ActivityItem {
  id: string;
  type: string;
  description: string;
  timestamp: string;
  icon: typeof BookOpen;
  color: string;
  score?: string;
  amount?: string;
}

export function StudentActivityLog({ studentId }: StudentActivityLogProps) {
  // Fetch real activity data from activities table and related tables
  const { data: activities, isLoading } = useQuery({
    queryKey: ["student-activity", studentId],
    queryFn: async (): Promise<ActivityItem[]> => {
      const activitiesList: ActivityItem[] = [];

      // Fetch activities related to this student
      const { data: activitiesData } = await supabase
        .from("activities")
        .select("*")
        .eq("entity_type", "student")
        .eq("entity_id", studentId)
        .order("created_at", { ascending: false })
        .limit(50);

      // Fetch recent grades
      const { data: grades } = await supabase
        .from("grades")
        .select(`
          id,
          score,
          submitted_at,
          assessments!inner(
            name,
            total_marks,
            courses(name)
          )
        `)
        .eq("student_id", studentId)
        .order("submitted_at", { ascending: false })
        .limit(10);

      // Fetch recent payments
      const { data: payments } = await supabase
        .from("payments")
        .select(`
          id,
          amount,
          paid_at,
          invoices!inner(
            student_id
          )
        `)
        .eq("invoices.student_id", studentId)
        .eq("status", "completed")
        .order("paid_at", { ascending: false })
        .limit(10);

      // Fetch recent attendance records
      const { data: attendance } = await supabase
        .from("attendance_records")
        .select(`
          id,
          status,
          created_at,
          attendance_sessions!inner(
            date
          )
        `)
        .eq("student_id", studentId)
        .order("created_at", { ascending: false })
        .limit(10);

      // Convert grades to activities
      grades?.forEach(grade => {
        activitiesList.push({
          id: `grade-${grade.id}`,
          type: "grade",
          description: `Grade posted for ${grade.assessments?.courses?.name || grade.assessments?.name || "Assessment"}`,
          score: `${grade.score}/${grade.assessments?.total_marks || 100}`,
          timestamp: grade.submitted_at || new Date().toISOString(),
          icon: BookOpen,
          color: "text-blue-500",
        });
      });

      // Convert payments to activities
      payments?.forEach(payment => {
        activitiesList.push({
          id: `payment-${payment.id}`,
          type: "payment",
          description: "Fee payment received",
          amount: `KES ${Number(payment.amount).toLocaleString()}`,
          timestamp: payment.paid_at || new Date().toISOString(),
          icon: CreditCard,
          color: "text-green-500",
        });
      });

      // Convert attendance to activities
      attendance?.forEach(record => {
        activitiesList.push({
          id: `attendance-${record.id}`,
          type: "attendance",
          description: `Marked ${record.status}`,
          timestamp: record.created_at || new Date().toISOString(),
          icon: UserCheck,
          color: "text-purple-500",
        });
      });

      // Convert activities table entries
      activitiesData?.forEach(activity => {
        let icon = Activity;
        let color = "text-gray-500";
        let description = activity.action;

        if (activity.metadata) {
          const meta = activity.metadata as Record<string, unknown>;
          if (meta.description) description = String(meta.description);
        }

        activitiesList.push({
          id: activity.id,
          type: activity.entity_type,
          description,
          timestamp: activity.created_at,
          icon,
          color,
        });
      });

      // Sort by timestamp and return
      return activitiesList
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
        .slice(0, 20); // Return most recent 20
    },
    enabled: !!studentId,
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Recent Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[400px] pr-4">
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex gap-3">
                  <Skeleton className="h-5 w-5 rounded" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    );
  }

  const activitiesList: ActivityItem[] = activities || [];
  const fallbackActivities: ActivityItem[] = [
    {
      id: "1",
      type: "grade",
      description: "Grade posted for Mathematics Mid-Term",
      score: "85/100",
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      icon: BookOpen,
      color: "text-blue-500",
    },
    {
      id: "2",
      type: "payment",
      description: "Fee payment received",
      amount: "KES 30,000",
      timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
      icon: CreditCard,
      color: "text-green-500",
    },
    {
      id: "3",
      type: "attendance",
      description: "Marked present",
      timestamp: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(),
      icon: UserCheck,
      color: "text-purple-500",
    },
    {
      id: "4",
      type: "communication",
      description: "Parent notification sent",
      timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      icon: MessageSquare,
      color: "text-orange-500",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Activity className="h-5 w-5" />
          Recent Activity
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[400px] pr-4">
          {activitiesList.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Activity className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No recent activity found</p>
            </div>
          ) : (
            <div className="space-y-4">
              {activitiesList.map((activity) => {
              const Icon = activity.icon;
              return (
                <div key={activity.id} className="flex gap-3">
                  <div className={`mt-1 ${activity.color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <p className="font-medium text-sm">{activity.description}</p>
                    {activity.score && (
                      <Badge variant="outline">{activity.score}</Badge>
                    )}
                    {activity.amount && (
                      <Badge variant="default">{activity.amount}</Badge>
                    )}
                    <p className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(activity.timestamp), {
                        addSuffix: true,
                      })}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
