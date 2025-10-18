import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Send, CheckCircle, AlertCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

const GradeRelease = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Grade Release</h1>
          <p className="text-muted-foreground">
            Final release step after HOD and Exam verification
          </p>
        </div>
        <Button>
          <Send className="mr-2 h-4 w-4" />
          Release Grades
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Release Readiness Checklist</CardTitle>
          <CardDescription>Prerequisites must be satisfied before release</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm">HOD Verification Complete</span>
            <Badge variant="outline" className="gap-1">
              <CheckCircle className="h-3 w-3 text-green-600" />
              Complete
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">Exam Verification Complete</span>
            <Badge variant="outline" className="gap-1">
              <AlertCircle className="h-3 w-3 text-yellow-600" />
              Pending
            </Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm">All Grades Entered</span>
            <Badge variant="outline" className="gap-1">
              <CheckCircle className="h-3 w-3 text-green-600" />
              Complete
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default GradeRelease;
