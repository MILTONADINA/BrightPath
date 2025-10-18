import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Award } from "lucide-react";

const StudentGrades = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">My Grades & Progress</h1>
        <p className="text-muted-foreground">
          View your released grades and track progress
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Current Term
            </CardTitle>
            <CardDescription>Released grades only</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              View your term report cards and subject performance
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5" />
              Progress Report
            </CardTitle>
            <CardDescription>Simple visual progress</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Track your academic improvement over time
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default StudentGrades;
