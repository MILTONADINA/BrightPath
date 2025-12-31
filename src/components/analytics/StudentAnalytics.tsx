import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import PeopleIcon from "@mui/icons-material/People";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import PersonRemoveIcon from "@mui/icons-material/PersonRemove";
import SchoolIcon from "@mui/icons-material/School";
import { StudentAtRiskCard } from "./StudentAtRiskCard";
import { StudentEngagementCard } from "./StudentEngagementCard";
import { ClassComparisonCard } from "./ClassComparisonCard";
import { useAdvancedAnalytics } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function StudentAnalytics() {
  const { isLoading, error } = useAdvancedAnalytics();

  if (isLoading) return <LoadingSpinner />;
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertDescription>Failed to load student analytics</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-5 md:space-y-6">
      {/* Overview Stats */}
      <div className="grid gap-5 sm:gap-4 grid-cols-1 sm:grid-cols-2 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">Total Students</CardTitle>
            <PeopleIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">850</div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              +12 from last month
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">New Enrollments</CardTitle>
            <PersonAddIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">23</div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              This month
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">Withdrawals</CardTitle>
            <PersonRemoveIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">5</div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              This month
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2 p-5 sm:p-4 md:p-6">
            <CardTitle className="text-base sm:text-sm md:text-sm font-medium">Graduation Rate</CardTitle>
            <SchoolIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="p-5 sm:p-4 md:p-6">
            <div className="text-3xl sm:text-2xl md:text-2xl font-bold">94.2%</div>
            <p className="text-sm sm:text-xs md:text-xs text-muted-foreground mt-2 sm:mt-1">
              Last academic year
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Analytics */}
      <div className="grid gap-6 sm:gap-5 grid-cols-1 md:grid-cols-2">
        <StudentAtRiskCard />
        <StudentEngagementCard />
      </div>

      {/* Class Comparison */}
      <ClassComparisonCard />
    </div>
  );
}