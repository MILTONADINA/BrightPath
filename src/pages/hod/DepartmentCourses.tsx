import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BookOpen, Users } from "lucide-react";

const DepartmentCourses = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Department Courses & Staff</h1>
        <p className="text-muted-foreground">
          Manage course assignments and department resources
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5" />
              Courses
            </CardTitle>
            <CardDescription>Department course catalog</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              View and manage department courses
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Staff Assignments
            </CardTitle>
            <CardDescription>Course and teacher mappings</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Manage staff course assignments and workload
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default DepartmentCourses;
