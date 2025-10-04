import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StudentSelector } from "@/components/parents/StudentSelector";
import { useState } from "react";
import { BookOpen, Calendar, CreditCard, Bell, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";

const ParentDashboard = () => {
  const [selectedStudentId, setSelectedStudentId] = useState<string>();
  const navigate = useNavigate();

  // Mock data
  const quickStats = [
    {
      title: "Academic Performance",
      value: "85%",
      description: "Overall average this term",
      icon: TrendingUp,
      color: "text-success",
      bgColor: "bg-success/10",
    },
    {
      title: "Attendance Rate",
      value: "93%",
      description: "Present 28/30 days",
      icon: Calendar,
      color: "text-primary",
      bgColor: "bg-primary/10",
    },
    {
      title: "Fee Balance",
      value: "KES 15,000",
      description: "Outstanding amount",
      icon: CreditCard,
      color: "text-warning",
      bgColor: "bg-warning/10",
    },
    {
      title: "Unread Messages",
      value: "3",
      description: "New notifications",
      icon: Bell,
      color: "text-destructive",
      bgColor: "bg-destructive/10",
    },
  ];

  const recentActivity = [
    { type: "grade", message: "New grade posted: Mathematics - 92%", time: "2 hours ago" },
    { type: "attendance", message: "Marked present for morning session", time: "5 hours ago" },
    { type: "payment", message: "Payment received: KES 20,000", time: "1 day ago" },
    { type: "message", message: "New message from Class Teacher", time: "2 days ago" },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Parent Dashboard</h1>
          <p className="text-muted-foreground">
            Welcome back! Here's an overview of your child's academic journey
          </p>
        </div>

        <StudentSelector
          selectedStudentId={selectedStudentId}
          onStudentChange={setSelectedStudentId}
        />

        {selectedStudentId ? (
          <>
            {/* Quick Stats */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {quickStats.map((stat, index) => {
                const Icon = stat.icon;
                return (
                  <Card key={index}>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-muted-foreground">{stat.title}</p>
                          <p className="text-2xl font-bold mt-2">{stat.value}</p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {stat.description}
                          </p>
                        </div>
                        <div className={`h-12 w-12 rounded-full ${stat.bgColor} flex items-center justify-center`}>
                          <Icon className={`h-6 w-6 ${stat.color}`} />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Quick Actions */}
            <Card>
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
                <CardDescription>Access key features for your student</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <Button
                    variant="outline"
                    className="h-auto py-4 flex-col gap-2"
                    onClick={() => navigate("/parent-portal")}
                  >
                    <BookOpen className="h-6 w-6" />
                    <span>View Progress</span>
                  </Button>
                  <Button
                    variant="outline"
                    className="h-auto py-4 flex-col gap-2"
                    onClick={() => navigate("/parent-portal")}
                  >
                    <Calendar className="h-6 w-6" />
                    <span>Attendance</span>
                  </Button>
                  <Button
                    variant="outline"
                    className="h-auto py-4 flex-col gap-2"
                    onClick={() => navigate("/parent-portal")}
                  >
                    <CreditCard className="h-6 w-6" />
                    <span>Pay Fees</span>
                  </Button>
                  <Button
                    variant="outline"
                    className="h-auto py-4 flex-col gap-2"
                    onClick={() => navigate("/parent-portal")}
                  >
                    <Bell className="h-6 w-6" />
                    <span>Messages</span>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Recent Activity */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Activity</CardTitle>
                <CardDescription>Latest updates about your student</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {recentActivity.map((activity, index) => (
                    <div key={index} className="flex items-start gap-3 pb-4 border-b last:border-0">
                      <div className="h-2 w-2 rounded-full bg-primary mt-2" />
                      <div className="flex-1">
                        <p className="text-sm">{activity.message}</p>
                        <p className="text-xs text-muted-foreground mt-1">{activity.time}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Upcoming Events */}
            <Card>
              <CardHeader>
                <CardTitle>Upcoming Events</CardTitle>
                <CardDescription>Important dates and deadlines</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[
                    { event: "Parent-Teacher Meeting", date: "Jan 20, 2025", type: "meeting" },
                    { event: "Mid-Term Exams", date: "Feb 1-5, 2025", type: "exam" },
                    { event: "Fee Payment Deadline", date: "Jan 31, 2025", type: "payment" },
                  ].map((item, index) => (
                    <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                      <div>
                        <p className="font-medium">{item.event}</p>
                        <p className="text-sm text-muted-foreground">{item.date}</p>
                      </div>
                      <Badge variant="outline">{item.type}</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </>
        ) : (
          <Card>
            <CardContent className="text-center py-12">
              <BookOpen className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-lg font-medium mb-2">Select a Student</p>
              <p className="text-muted-foreground">
                Choose a student above to view their information and progress
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
};

export default ParentDashboard;
