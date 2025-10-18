import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Save, Edit } from "lucide-react";

const GradeEntry = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Grade Entry</h1>
          <p className="text-muted-foreground">
            Enter and edit marks for your courses
          </p>
        </div>
        <Button>
          <Save className="mr-2 h-4 w-4" />
          Save Grades
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Edit className="h-5 w-5" />
            Grade Entry Form
          </CardTitle>
          <CardDescription>Enter marks and see moderation feedback</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Select assessment and class to begin grade entry
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default GradeEntry;
