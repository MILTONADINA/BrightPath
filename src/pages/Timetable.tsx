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
          <h1 className="text-4xl sm:text-3xl md:text-4xl font-bold">Timetable & Schedule</h1>
          <p className="text-lg sm:text-base text-muted-foreground mt-2 sm:mt-1">
            Manage class schedules, periods, and teacher assignments
          </p>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="class" className="space-y-6 sm:space-y-6">
          <TabsList className="w-full sm:w-auto flex-wrap h-auto gap-2 sm:gap-0 p-1.5 sm:p-1">
            <TabsTrigger value="class" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-4 sm:px-3 touch-manipulation flex-1 sm:flex-initial">
              <span className="hidden sm:inline">Class Timetables</span>
              <span className="sm:hidden">Class</span>
            </TabsTrigger>
            <TabsTrigger value="teacher" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-4 sm:px-3 touch-manipulation flex-1 sm:flex-initial">
              <span className="hidden sm:inline">Teacher Schedules</span>
              <span className="sm:hidden">Teachers</span>
            </TabsTrigger>
            <TabsTrigger value="manage" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-4 sm:px-3 touch-manipulation flex-1 sm:flex-initial">
              <span className="hidden sm:inline">Manage Slots</span>
              <span className="sm:hidden">Slots</span>
            </TabsTrigger>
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
