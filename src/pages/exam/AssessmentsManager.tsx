import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Settings } from "lucide-react";

const AssessmentsManager = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Assessments Manager</h1>
          <p className="text-muted-foreground">
            Define assessment frameworks across all classes
          </p>
        </div>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Create Framework
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Assessment Frameworks
          </CardTitle>
          <CardDescription>School-wide assessment structure and weightings</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Define frameworks, publish windows, and manage weightings
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default AssessmentsManager;
