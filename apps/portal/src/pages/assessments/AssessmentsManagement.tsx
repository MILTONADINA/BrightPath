import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import QuizIcon from "@mui/icons-material/Quiz";
import AssignmentIcon from "@mui/icons-material/Assignment";
import SchoolIcon from "@mui/icons-material/School";
import QuizIcon from "@mui/icons-material/Quiz";
import SearchIcon from "@mui/icons-material/Search";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { AssessmentsTable } from "@/components/assessments/AssessmentsTable";
import GradesTable from "@/components/assessments/GradesTable";
import CreateAssessmentDialog from "@/components/assessments/CreateAssessmentDialog";
import AssessmentStats from "@/components/assessments/AssessmentStats";
import QuizAuthoringPanel from "@/components/assessments/lms-quiz/QuizAuthoringPanel";
import Box from "@mui/material/Box";
import LmsQuizSection from "@/components/assessments/lms-quiz/LmsQuizSection";
import { useLmsQuizList } from "@/components/assessments/lms-quiz/useLmsQuizList";

export default function AssessmentsManagement() {
  const [searchQuery, setSearchQuery] = useState("");
  // Feature 70: the Quizzes tab renders only after the server affirmatively returns the list;
  // a direct ?tab=quizzes visit shows the section's neutral "not available" state otherwise.
  const [searchParams] = useSearchParams();
  const { available: quizzesAvailable } = useLmsQuizList();

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Assessments &amp; Grading</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage assessments, record grades, and track student performance
          </Box>
        </div>
        <CreateAssessmentDialog />
      </Box>

      <AssessmentStats />

      <Tabs defaultValue={searchParams.get("tab") === "quizzes" ? "quizzes" : "assessments"} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList>
          <TabsTrigger value="assessments" style={{ gap: 8 }}>
            <AssignmentIcon sx={{ height: 16, width: 16 }} />
            Assessments
          </TabsTrigger>
          <TabsTrigger value="grades" style={{ gap: 8 }}>
            <SchoolIcon sx={{ height: 16, width: 16 }} />
            Grades
          </TabsTrigger>
          {quizzesAvailable && (
            <TabsTrigger value="quizzes" sx={{ gap: 1 }}>
              <QuizIcon sx={{ height: 16, width: 16 }} />
              Quizzes
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="quizzes" sx={{ mt: 0 }}>
          <Card>
            <CardContent sx={{ pt: 3 }}>
              <QuizAuthoringPanel />
            </CardContent>
          </Card>
        </TabsContent>

        <Card>
          <CardHeader>
            <CardTitle>Search</CardTitle>
            <Box sx={{ position: 'relative' }}>
              <SearchIcon sx={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', left: 12, height: 16, width: 16, color: 'text.secondary' }} />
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
            <TabsContent value="quizzes" sx={{ mt: 0 }}>
              <LmsQuizSection />
            </TabsContent>
          </CardContent>
        </Card>
      </Tabs>
    </Box>
  );
}
