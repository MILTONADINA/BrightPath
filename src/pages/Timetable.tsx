import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ClassTimetableTab } from "@/components/timetable/ClassTimetableTab";
import { TeacherTimetableTab } from "@/components/timetable/TeacherTimetableTab";
import { ManageSlotsTab } from "@/components/timetable/ManageSlotsTab";

const Timetable = () => {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold">Timetable & Schedule</h1>
          <p className="text-muted-foreground">
            Manage class schedules, periods, and teacher assignments
          </p>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="class" className="space-y-6">
          <TabsList>
            <TabsTrigger value="class">Class Timetables</TabsTrigger>
            <TabsTrigger value="teacher">Teacher Schedules</TabsTrigger>
            <TabsTrigger value="manage">Manage Slots</TabsTrigger>
          </TabsList>

          <TabsContent value="class">
            <ClassTimetableTab />
          </TabsContent>

          <TabsContent value="teacher">
            <TeacherTimetableTab />
          </TabsContent>

          <TabsContent value="manage">
            <ManageSlotsTab />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default Timetable;
