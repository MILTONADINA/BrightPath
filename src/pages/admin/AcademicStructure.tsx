import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Plus, Calendar, BookOpen, Users } from "lucide-react";

const AcademicStructure = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Academic Structure</h1>
          <p className="text-muted-foreground">
            Manage academic years, terms, programs, and class sections
          </p>
        </div>
      </div>

      <Tabs defaultValue="years" className="space-y-6">
        <TabsList>
          <TabsTrigger value="years">Academic Years</TabsTrigger>
          <TabsTrigger value="programs">Programs</TabsTrigger>
          <TabsTrigger value="sections">Class Sections</TabsTrigger>
        </TabsList>

        <TabsContent value="years" className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">Academic Years & Terms</h2>
            <Button>
              <Calendar className="mr-2 h-4 w-4" />
              Add Academic Year
            </Button>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>2024/2025</CardTitle>
              <CardDescription>Current academic year</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Configure academic years and term dates here
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="programs" className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">Programs</h2>
            <Button>
              <BookOpen className="mr-2 h-4 w-4" />
              Add Program
            </Button>
          </div>
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">
                Manage programs (e.g., Primary, Secondary, A-Level)
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sections" className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">Class Sections</h2>
            <Button>
              <Users className="mr-2 h-4 w-4" />
              Add Section
            </Button>
          </div>
          <Card>
            <CardContent className="pt-6">
              <p className="text-sm text-muted-foreground">
                Manage class sections and capacity
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AcademicStructure;
