import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AssessmentsTab } from "@/components/grades/AssessmentsTab";
import { GradeEntryTab } from "@/components/grades/GradeEntryTab";
import { StudentGradesView } from "@/components/grades/StudentGradesView";
import { FeatureGate } from "@/components/ui/FeatureGate";

const Grades = () => {
  return (
    <div className="space-y-4 sm:space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-4xl sm:text-3xl md:text-4xl font-bold">Grades & Assessments</h1>
          <p className="text-lg sm:text-base text-muted-foreground mt-2 sm:mt-1">
            Manage exams, tests, and student grades
          </p>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="assessments" className="space-y-6 sm:space-y-5 md:space-y-6">
          <TabsList className="w-full sm:w-auto gap-2 sm:gap-1 h-auto flex-wrap p-2 sm:p-1.5 md:p-1">
            <FeatureGate permission="create_assessments">
              <TabsTrigger value="assessments" className="flex-1 sm:flex-initial text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-5 sm:px-4 md:px-3 touch-manipulation">
                <span className="hidden sm:inline">Assessments</span>
                <span className="sm:hidden">Tests</span>
              </TabsTrigger>
            </FeatureGate>
            <FeatureGate permission="enter_grades">
              <TabsTrigger value="grade-entry" className="flex-1 sm:flex-initial text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-5 sm:px-4 md:px-3 touch-manipulation">
                <span className="hidden sm:inline">Grade Entry</span>
                <span className="sm:hidden">Entry</span>
              </TabsTrigger>
            </FeatureGate>
            <FeatureGate permission="view_own_grades">
              <TabsTrigger value="my-grades" className="flex-1 sm:flex-initial text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-5 sm:px-4 md:px-3 touch-manipulation">
                <span className="hidden sm:inline">My Grades</span>
                <span className="sm:hidden">Grades</span>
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
    </div>
  );
};

export default Grades;
