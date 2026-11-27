import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ClassTimetableTab } from "@/components/timetable/ClassTimetableTab";
import { TeacherTimetableTab } from "@/components/timetable/TeacherTimetableTab";
import { ManageSlotsTab } from "@/components/timetable/ManageSlotsTab";
import { TimetableDraftTab } from "@/components/timetable-draft/TimetableDraftTab";
import TimetablePublicationTab from "@/components/timetable-publication/TimetablePublicationTab";
import Box from "@mui/material/Box";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { timetableAuthoringTabsEnabled } from "./timetable-release-profile";

const Timetable = () => {
  if (!timetableAuthoringTabsEnabled()) {
    return (
      <DashboardLayout>
        <Box component="h1" sx={{ fontSize: { md: '2.25rem' }, fontWeight: 700 }}>Timetable</Box>
        <Box component="p" role="status">Not available in this release.</Box>
      </DashboardLayout>
    );
  }

  return <TimetableAuthoring />;
};

function TimetableAuthoring() {
  // A draft link (?draft=<id>) opens straight on the drafts tab.
  const [params] = useSearchParams();
  const [tab, setTab] = useState(() => (params.has("draft") ? "drafts" : "class"));

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <div>
          <Box component="h1" sx={{ fontSize: { md: '2.25rem' }, fontWeight: 700 }}>Timetable &amp; Schedule</Box>
          <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 0.5 } }}>
            Manage class schedules, periods, and teacher assignments
          </Box>
        </div>

        {/* Tabs */}
        <Tabs value={tab} onValueChange={setTab} sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 3 } }}>
          <TabsList sx={{ width: { sm: 'auto' }, flexWrap: 'wrap', height: 'auto', gap: { sm: 0 }, p: { sm: 0.5 } }}>
            <TabsTrigger value="class" sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '36px' }, px: { sm: 1.5 }, flex: 1 }}>
              <Box component="span" sx={{ display: { sm: 'inline' } }}>Class Timetables</Box>
              <Box component="span" sx={{ display: { sm: 'none' } }}>Class</Box>
            </TabsTrigger>
            <TabsTrigger value="teacher" sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '36px' }, px: { sm: 1.5 }, flex: 1 }}>
              <Box component="span" sx={{ display: { sm: 'inline' } }}>Teacher Schedules</Box>
              <Box component="span" sx={{ display: { sm: 'none' } }}>Teachers</Box>
            </TabsTrigger>
            <TabsTrigger value="manage" sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '36px' }, px: { sm: 1.5 }, flex: 1 }}>
              <Box component="span" sx={{ display: { sm: 'inline' } }}>Manage Slots</Box>
              <Box component="span" sx={{ display: { sm: 'none' } }}>Slots</Box>
            </TabsTrigger>
            <TabsTrigger value="drafts">Drafts &amp; publishing</TabsTrigger>
            <TabsTrigger value="publication">Publication</TabsTrigger>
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

          <TabsContent value="drafts">
            <TimetableDraftTab />
          </TabsContent>

          <TabsContent value="publication">
            <TimetablePublicationTab onRequestSupersede={() => setTab("drafts")} />
          </TabsContent>
        </Tabs>
      </Box>
    </DashboardLayout>
  );
};

export default Timetable;
