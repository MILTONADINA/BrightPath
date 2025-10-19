import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { AcademicYearsTab } from "@/components/academic/AcademicYearsTab";
import { TermsTab } from "@/components/academic/TermsTab";
import { ProgramsTab } from "@/components/academic/ProgramsTab";
import { ClassSectionsTab } from "@/components/academic/ClassSectionsTab";
import { CoursesTab } from "@/components/academic/CoursesTab";

const AcademicSetup = () => {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-4xl sm:text-3xl md:text-4xl font-bold">Academic Setup</h1>
          <p className="text-lg sm:text-base text-muted-foreground mt-2 sm:mt-1">
            Manage academic years, terms, programs, classes, and courses
          </p>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="years" className="space-y-6 sm:space-y-6">
          <TabsList className="grid w-full grid-cols-5 gap-1.5 sm:gap-1 h-auto sm:h-10 p-1.5 sm:p-1">
            <TabsTrigger value="years" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-3 sm:px-2 touch-manipulation">
              <span className="hidden lg:inline">Academic Years</span>
              <span className="lg:hidden">Years</span>
            </TabsTrigger>
            <TabsTrigger value="terms" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-3 sm:px-2 touch-manipulation">Terms</TabsTrigger>
            <TabsTrigger value="programs" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-3 sm:px-2 touch-manipulation">
              <span className="hidden lg:inline">Programs</span>
              <span className="lg:hidden">Prog</span>
            </TabsTrigger>
            <TabsTrigger value="classes" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-3 sm:px-2 touch-manipulation">
              <span className="hidden lg:inline">Class Sections</span>
              <span className="lg:hidden">Classes</span>
            </TabsTrigger>
            <TabsTrigger value="courses" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-3 sm:px-2 touch-manipulation">Courses</TabsTrigger>
          </TabsList>

          <TabsContent value="years">
            <AcademicYearsTab />
          </TabsContent>

          <TabsContent value="terms">
            <TermsTab />
          </TabsContent>

          <TabsContent value="programs">
            <ProgramsTab />
          </TabsContent>

          <TabsContent value="classes">
            <ClassSectionsTab />
          </TabsContent>

          <TabsContent value="courses">
            <CoursesTab />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default AcademicSetup;
