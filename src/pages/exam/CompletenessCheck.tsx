import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, AlertTriangle } from "lucide-react";

const CompletenessCheck = () => {
  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl sm:text-3xl font-bold truncate">Completeness Verification</h1>
          <p className="text-sm sm:text-base text-muted-foreground mt-1">
            Verify exam completeness and mark as Exam Verified
          </p>
        </div>
        <Button className="shrink-0 w-full sm:w-auto touch-manipulation">
          <CheckCircle className="mr-2 h-4 w-4" />
          Mark Verified
        </Button>
      </div>

      <Card>
        <CardHeader className="space-y-2">
          <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
            <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
            <span className="truncate">Coverage Heatmap</span>
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm">Subject × Class × Assessment status</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-xs sm:text-sm text-muted-foreground">
            View missing marks, late submissions, and exceptions
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default CompletenessCheck;
