import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Search, ClipboardList, GraduationCap } from "lucide-react";
import AssessmentsTable from "@/components/assessments/AssessmentsTable";
import GradesTable from "@/components/assessments/GradesTable";
import CreateAssessmentDialog from "@/components/assessments/CreateAssessmentDialog";
import AssessmentStats from "@/components/assessments/AssessmentStats";

export default function AssessmentsManagement() {
  const [searchQuery, setSearchQuery] = useState("");

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Assessments & Grading</h1>
          <p className="text-muted-foreground">
            Manage assessments, record grades, and track student performance
          </p>
        </div>
        <CreateAssessmentDialog />
      </div>

      <AssessmentStats />

      <Tabs defaultValue="assessments" className="space-y-4">
        <TabsList>
          <TabsTrigger value="assessments" className="gap-2">
            <ClipboardList className="h-4 w-4" />
            Assessments
          </TabsTrigger>
          <TabsTrigger value="grades" className="gap-2">
            <GraduationCap className="h-4 w-4" />
            Grades
          </TabsTrigger>
        </TabsList>

        <Card>
          <CardHeader>
            <CardTitle>Search</CardTitle>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, class, or subject..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </CardHeader>
          <CardContent>
            <TabsContent value="assessments" className="mt-0">
              <AssessmentsTable searchQuery={searchQuery} />
            </TabsContent>
            <TabsContent value="grades" className="mt-0">
              <GradesTable searchQuery={searchQuery} />
            </TabsContent>
          </CardContent>
        </Card>
      </Tabs>
    </div>
  );
}
