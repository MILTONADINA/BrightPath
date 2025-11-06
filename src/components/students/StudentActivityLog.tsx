import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Activity, BookOpen, CreditCard, UserCheck, MessageSquare } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface StudentActivityLogProps {
  studentId: string;
}

interface ActivityItem {
  id: string;
  type: string;
  description: string;
  timestamp: string;
  icon: unknown;
  color: string;
  score?: string;
  amount?: string;
}

export function StudentActivityLog({ studentId }: StudentActivityLogProps) {
  // Mock data - in real app, fetch from activities table
  const activities: ActivityItem[] = [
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
          <div className="space-y-4">
            {activities.map((activity) => {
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
        </ScrollArea>
      </CardContent>
    </Card>
  );
}