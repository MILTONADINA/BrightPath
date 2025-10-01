import { useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { StudentProgress } from "@/components/parent/StudentProgress";
import { AttendanceHistory } from "@/components/parent/AttendanceHistory";
import { FeeStatus } from "@/components/parent/FeeStatus";
import { CommunicationCenter } from "@/components/parent/CommunicationCenter";
import { StudentSelector } from "@/components/parent/StudentSelector";
import { AttendanceCalendar } from "@/components/attendance/AttendanceCalendar";
import { BookOpen, Calendar, CreditCard, MessageSquare } from "lucide-react";

const ParentPortal = () => {
  const [selectedStudentId, setSelectedStudentId] = useState<string>();

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Parent Portal</h1>
          <p className="text-muted-foreground">
            Monitor your child's academic progress and school activities
          </p>
        </div>

        <StudentSelector
          selectedStudentId={selectedStudentId}
          onStudentChange={setSelectedStudentId}
        />

        {selectedStudentId ? (
          <Tabs defaultValue="progress" className="space-y-6">
            <TabsList>
              <TabsTrigger value="progress">
                <BookOpen className="h-4 w-4 mr-2" />
                Academic Progress
              </TabsTrigger>
              <TabsTrigger value="attendance">
                <Calendar className="h-4 w-4 mr-2" />
                Attendance
              </TabsTrigger>
              <TabsTrigger value="fees">
                <CreditCard className="h-4 w-4 mr-2" />
                Fee Status
              </TabsTrigger>
              <TabsTrigger value="communication">
                <MessageSquare className="h-4 w-4 mr-2" />
                Messages
              </TabsTrigger>
            </TabsList>

            <TabsContent value="progress">
              <StudentProgress studentId={selectedStudentId} />
            </TabsContent>

            <TabsContent value="attendance" className="space-y-4">
              <AttendanceHistory studentId={selectedStudentId} />
              <AttendanceCalendar studentId={selectedStudentId} />
            </TabsContent>

            <TabsContent value="fees">
              <FeeStatus studentId={selectedStudentId} />
            </TabsContent>

            <TabsContent value="communication">
              <CommunicationCenter studentId={selectedStudentId} />
            </TabsContent>
          </Tabs>
        ) : (
          <Card>
            <CardContent className="text-center py-12">
              <p className="text-muted-foreground">
                Please select a student to view their information
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
};

export default ParentPortal;
