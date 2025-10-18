import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, FolderOpen } from "lucide-react";

const Materials = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Course Materials</h1>
          <p className="text-muted-foreground">
            Upload and share resources for your courses
          </p>
        </div>
        <Button>
          <Upload className="mr-2 h-4 w-4" />
          Upload Material
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderOpen className="h-5 w-5" />
            My Materials
          </CardTitle>
          <CardDescription>Uploaded resources and assignments</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Upload files, assignments, and notes for your students
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default Materials;
