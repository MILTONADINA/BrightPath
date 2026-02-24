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

const AcademicStructure = () => {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Structure"
        description="Manage academic years, terms, programs, classes, and courses"
      />

      <Tabs defaultValue="years" className="space-y-6">
        <TabsList className="grid w-full grid-cols-6 h-auto">
          <TabsTrigger value="years" className="flex items-center gap-2">
            <CalendarTodayIcon className="h-4 w-4 hidden sm:block" />
            <span className="hidden md:inline">Academic Years</span>
            <span className="md:hidden">Years</span>
          </TabsTrigger>
          <TabsTrigger value="terms" className="flex items-center gap-2">
            <CalendarTodayIcon className="h-4 w-4 hidden sm:block" />
            <span>Terms</span>
          </TabsTrigger>
          <TabsTrigger value="programs" className="flex items-center gap-2">
            <SchoolIcon className="h-4 w-4 hidden sm:block" />
            <span className="hidden md:inline">Programs</span>
            <span className="md:hidden">Prog</span>
          </TabsTrigger>
          <TabsTrigger value="classes" className="flex items-center gap-2">
            <PeopleIcon className="h-4 w-4 hidden sm:block" />
            <span>Classes</span>
          </TabsTrigger>
          <TabsTrigger value="courses" className="flex items-center gap-2">
            <LocalLibraryIcon className="h-4 w-4 hidden sm:block" />
            <span>Courses</span>
          </TabsTrigger>
          <TabsTrigger value="subjects" className="flex items-center gap-2">
            <MenuBookIcon className="h-4 w-4 hidden sm:block" />
            <span>Subjects</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="years" className="space-y-4">
          <AcademicYearsTab />
        </TabsContent>

        <TabsContent value="terms" className="space-y-4">
          <TermsTab />
        </TabsContent>

        <TabsContent value="programs" className="space-y-4">
          <ProgramsTab />
        </TabsContent>

        <TabsContent value="classes" className="space-y-4">
          <ClassSectionsTab />
        </TabsContent>

        <TabsContent value="courses" className="space-y-4">
          <CoursesTab />
        </TabsContent>

        <TabsContent value="subjects" className="space-y-4">
          <SubjectsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AcademicStructure;
