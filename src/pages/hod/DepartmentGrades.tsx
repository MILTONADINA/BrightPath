import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, AlertCircle } from "lucide-react";

const DepartmentGrades = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Department Grades</h1>
          <p className="text-muted-foreground">
            Verify grades for department subjects (HOD Verified step)
          </p>
        </div>
        <Button>
          <CheckCircle className="mr-2 h-4 w-4" />
          Verify Selected
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5" />
            Pending Verification
          </CardTitle>
          <CardDescription>Grades awaiting HOD verification</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Review and verify department grades; track issues back to teachers
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default DepartmentGrades;
