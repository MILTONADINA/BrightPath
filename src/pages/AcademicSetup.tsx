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
          <h1 className="text-3xl font-bold">Academic Setup</h1>
          <p className="text-muted-foreground">
            Manage academic years, terms, programs, classes, and courses
          </p>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="years" className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="years">Academic Years</TabsTrigger>
            <TabsTrigger value="terms">Terms</TabsTrigger>
            <TabsTrigger value="programs">Programs</TabsTrigger>
            <TabsTrigger value="classes">Class Sections</TabsTrigger>
            <TabsTrigger value="courses">Courses</TabsTrigger>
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
