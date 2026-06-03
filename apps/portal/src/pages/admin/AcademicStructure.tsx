/**
 * Academic Structure Management Page
 * Complete implementation using existing tab components
 */

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import LocalLibraryIcon from "@mui/icons-material/LocalLibrary";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import SchoolIcon from "@mui/icons-material/School";
import { PageHeader } from "@/components/shared/PageHeader";
import { AcademicYearsTab } from "@/components/academic/AcademicYearsTab";
import { TermsTab } from "@/components/academic/TermsTab";
import { ProgramsTab } from "@/components/academic/ProgramsTab";
import { ClassSectionsTab } from "@/components/academic/ClassSectionsTab";
import { CoursesTab } from "@/components/academic/CoursesTab";
import { SubjectsTab } from "@/components/academic/SubjectsTab";
import Box from "@mui/material/Box";

const AcademicStructure = () => {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Academic Structure"
        description="Manage academic years, terms, programs, classes, and courses"
      />

      <Tabs defaultValue="years" sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(6, 1fr)', height: 'auto' }}>
          <TabsTrigger value="years" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CalendarTodayIcon sx={{ height: 16, width: 16, display: { sm: 'block' } }} />
            <Box component="span" sx={{ display: { md: 'inline' } }}>Academic Years</Box>
            <Box component="span" sx={{ display: { md: 'none' } }}>Years</Box>
          </TabsTrigger>
          <TabsTrigger value="terms" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CalendarTodayIcon sx={{ height: 16, width: 16, display: { sm: 'block' } }} />
            <span>Terms</span>
          </TabsTrigger>
          <TabsTrigger value="programs" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <SchoolIcon sx={{ height: 16, width: 16, display: { sm: 'block' } }} />
            <Box component="span" sx={{ display: { md: 'inline' } }}>Programs</Box>
            <Box component="span" sx={{ display: { md: 'none' } }}>Prog</Box>
          </TabsTrigger>
          <TabsTrigger value="classes" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PeopleIcon sx={{ height: 16, width: 16, display: { sm: 'block' } }} />
            <span>Classes</span>
          </TabsTrigger>
          <TabsTrigger value="courses" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <LocalLibraryIcon sx={{ height: 16, width: 16, display: { sm: 'block' } }} />
            <span>Courses</span>
          </TabsTrigger>
          <TabsTrigger value="subjects" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MenuBookIcon sx={{ height: 16, width: 16, display: { sm: 'block' } }} />
            <span>Subjects</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="years" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <AcademicYearsTab />
        </TabsContent>

        <TabsContent value="terms" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TermsTab />
        </TabsContent>

        <TabsContent value="programs" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <ProgramsTab />
        </TabsContent>

        <TabsContent value="classes" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <ClassSectionsTab />
        </TabsContent>

        <TabsContent value="courses" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <CoursesTab />
        </TabsContent>

        <TabsContent value="subjects" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <SubjectsTab />
        </TabsContent>
      </Tabs>
    </Box>
  );
};

export default AcademicStructure;
