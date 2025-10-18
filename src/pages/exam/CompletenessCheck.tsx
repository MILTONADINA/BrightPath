import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, AlertTriangle } from "lucide-react";

const CompletenessCheck = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Completeness Verification</h1>
          <p className="text-muted-foreground">
            Verify exam completeness and mark as Exam Verified
          </p>
        </div>
        <Button>
          <CheckCircle className="mr-2 h-4 w-4" />
          Mark Verified
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            Coverage Heatmap
          </CardTitle>
          <CardDescription>Subject × Class × Assessment status</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            View missing marks, late submissions, and exceptions
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default CompletenessCheck;
