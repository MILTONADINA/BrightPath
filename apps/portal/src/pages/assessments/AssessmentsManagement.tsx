import { useState } from "react";
import AssignmentIcon from "@mui/icons-material/Assignment";
import SchoolIcon from "@mui/icons-material/School";
import SearchIcon from "@mui/icons-material/Search";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import AssessmentsTable from "@/components/assessments/AssessmentsTable";
import GradesTable from "@/components/assessments/GradesTable";
import CreateAssessmentDialog from "@/components/assessments/CreateAssessmentDialog";
import AssessmentStats from "@/components/assessments/AssessmentStats";
import Box from "@mui/material/Box";

export default function AssessmentsManagement() {
  const [searchQuery, setSearchQuery] = useState("");

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Assessments & Grading</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage assessments, record grades, and track student performance
          </Box>
        </div>
        <CreateAssessmentDialog />
      </Box>

      <AssessmentStats />

      <Tabs defaultValue="assessments" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList>
          <TabsTrigger value="assessments" sx={{ gap: 1 }}>
            <AssignmentIcon sx={{ height: 16, width: 16 }} />
            Assessments
          </TabsTrigger>
          <TabsTrigger value="grades" sx={{ gap: 1 }}>
            <SchoolIcon sx={{ height: 16, width: 16 }} />
            Grades
          </TabsTrigger>
        </TabsList>

        <Card>
          <CardHeader>
            <CardTitle>Search</CardTitle>
            <Box sx={{ position: 'relative' }}>
              <SearchIcon className="top-1/2 transform -translate-y-1/2" sx={{ position: 'absolute', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
              <Input
                placeholder="Search by name, class, or subject..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                sx={{ pl: 5 }}
              />
            </Box>
          </CardHeader>
          <CardContent>
            <TabsContent value="assessments" sx={{ mt: 0 }}>
              <AssessmentsTable searchQuery={searchQuery} />
            </TabsContent>
            <TabsContent value="grades" sx={{ mt: 0 }}>
              <GradesTable searchQuery={searchQuery} />
            </TabsContent>
          </CardContent>
        </Card>
      </Tabs>
    </Box>
  );
}
