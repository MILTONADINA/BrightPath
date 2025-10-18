import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Settings } from "lucide-react";

const AssessmentsManager = () => {
  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold truncate">Assessments Manager</h1>
          <p className="text-sm sm:text-base text-muted-foreground mt-1">
            Define assessment frameworks across all classes
          </p>
        </div>
        <Button className="shrink-0 w-full sm:w-auto touch-manipulation">
          <Plus className="mr-2 h-4 w-4" />
          Create Framework
        </Button>
      </div>

      <Card>
        <CardHeader className="space-y-2">
          <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
            <Settings className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
            <span className="truncate">Assessment Frameworks</span>
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm">School-wide assessment structure and weightings</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-xs sm:text-sm text-muted-foreground">
            Define frameworks, publish windows, and manage weightings
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default AssessmentsManager;
