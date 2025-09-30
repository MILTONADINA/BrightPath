import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { StudentProgress } from "@/components/parent/StudentProgress";
import { FeeStatus } from "@/components/parent/FeeStatus";
import { AttendanceHistory } from "@/components/parent/AttendanceHistory";
import { CommunicationCenter } from "@/components/parent/CommunicationCenter";
import { User, BookOpen, CreditCard, Calendar, MessageSquare } from "lucide-react";

const ParentPortal = () => {
  const { profile } = useAuth();

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold">Parent Portal</h1>
          <p className="text-muted-foreground">
            Monitor your child's academic progress, fees, and school activities
          </p>
        </div>

        {/* Welcome Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              Welcome, {profile?.full_name}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              Access your child's academic information, fee status, attendance records, and communicate with the school.
            </p>
          </CardContent>
        </Card>

        {/* Quick Stats */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-primary" />
                <p className="text-sm text-muted-foreground">Academic Progress</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">View Grades</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-success" />
                <p className="text-sm text-muted-foreground">Fee Status</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">Check Fees</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-warning" />
                <p className="text-sm text-muted-foreground">Attendance</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">Track Attendance</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-blue-500" />
                <p className="text-sm text-muted-foreground">Messages</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">Communicate</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="progress" className="space-y-6">
          <TabsList>
            <TabsTrigger value="progress">Academic Progress</TabsTrigger>
            <TabsTrigger value="fees">Fee Status</TabsTrigger>
            <TabsTrigger value="attendance">Attendance</TabsTrigger>
            <TabsTrigger value="communication">Messages</TabsTrigger>
          </TabsList>

          <TabsContent value="progress">
            <StudentProgress />
          </TabsContent>

          <TabsContent value="fees">
            <FeeStatus />
          </TabsContent>

          <TabsContent value="attendance">
            <AttendanceHistory />
          </TabsContent>

          <TabsContent value="communication">
            <CommunicationCenter />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default ParentPortal;
