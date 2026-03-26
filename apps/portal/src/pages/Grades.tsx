import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AssessmentsTab } from "@/components/grades/AssessmentsTab";
import { GradeEntryTab } from "@/components/grades/GradeEntryTab";
import { StudentGradesView } from "@/components/grades/StudentGradesView";
import { FeatureGate } from "@/components/ui/FeatureGate";
import Box from "@mui/material/Box";

const Grades = () => {
  return (
    <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 3 } ,  display: 'flex', flexDirection: 'column', gap: 2 }}>
        {/* Header */}
        <div>
          <Box component="h1" sx={{ fontSize: { md: '2.25rem' }, fontWeight: 700 }}>Grades & Assessments</Box>
          <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 0.5 } }}>
            Manage exams, tests, and student grades
          </Box>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="assessments" sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 } }}>
          <TabsList sx={{ width: { sm: 'auto' }, gap: { sm: 0.5 }, height: 'auto', flexWrap: 'wrap', p: { md: 0.5 } }}>
            <FeatureGate permission="create_assessments">
              <TabsTrigger value="assessments" sx={{ flex: 1, fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 } }}>
                <Box component="span" sx={{ display: { sm: 'inline' } }}>Assessments</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>Tests</Box>
              </TabsTrigger>
            </FeatureGate>
            <FeatureGate permission="enter_grades">
              <TabsTrigger value="grade-entry" sx={{ flex: 1, fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 } }}>
                <Box component="span" sx={{ display: { sm: 'inline' } }}>Grade Entry</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>Entry</Box>
              </TabsTrigger>
            </FeatureGate>
            <FeatureGate permission="view_own_grades">
              <TabsTrigger value="my-grades" sx={{ flex: 1, fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 } }}>
                <Box component="span" sx={{ display: { sm: 'inline' } }}>My Grades</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>Grades</Box>
              </TabsTrigger>
            </FeatureGate>
          </TabsList>

          <FeatureGate permission="create_assessments">
            <TabsContent value="assessments">
              <AssessmentsTab />
            </TabsContent>
          </FeatureGate>

          <FeatureGate permission="enter_grades">
            <TabsContent value="grade-entry">
              <GradeEntryTab />
            </TabsContent>
          </FeatureGate>

          <FeatureGate permission="view_own_grades">
            <TabsContent value="my-grades">
              <StudentGradesView />
            </TabsContent>
          </FeatureGate>
        </Tabs>
    </Box>
  );
};

export default Grades;
