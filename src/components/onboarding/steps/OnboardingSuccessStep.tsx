import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { CheckCircle2, Sparkles, ArrowRight } from "lucide-react";
import type { OnboardingStepProps } from "@/types/onboarding";
import { prodConsole } from "@/lib/production-logger";

export function OnboardingSuccessStep({ correlationId }: OnboardingStepProps) {
  const [enableDemoData, setEnableDemoData] = useState(false);
  const navigate = useNavigate();

  const handleComplete = () => {
    if (enableDemoData) {
      // In production, trigger demo data creation
      prodConsole.log("Creating demo data...");
    }
    navigate("/dashboard");
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Card>
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="rounded-full bg-primary/10 p-6">
              <CheckCircle2 className="h-16 w-16 text-primary" />
            </div>
          </div>
          <CardTitle className="text-2xl">Setup Complete!</CardTitle>
          <CardDescription>
            Your school management system is ready to use
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3 text-center">
            <div className="space-y-2">
              <div className="text-3xl font-bold text-primary">✓</div>
              <p className="text-sm font-medium">Organization</p>
              <p className="text-xs text-muted-foreground">Basic setup complete</p>
            </div>
            <div className="space-y-2">
              <div className="text-3xl font-bold text-primary">✓</div>
              <p className="text-sm font-medium">Integrations</p>
              <p className="text-xs text-muted-foreground">Channels configured</p>
            </div>
            <div className="space-y-2">
              <div className="text-3xl font-bold text-primary">✓</div>
              <p className="text-sm font-medium">Policies</p>
              <p className="text-xs text-muted-foreground">Defaults set</p>
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                Demo Data (Optional)
              </CardTitle>
              <CardDescription>
                Get started faster with sample students, classes, and courses
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label htmlFor="demoData">Enable Demo Data</Label>
                  <p className="text-sm text-muted-foreground">
                    Creates 20 students, 5 teachers, 3 classes, and 10 courses
                  </p>
                </div>
                <Switch
                  id="demoData"
                  checked={enableDemoData}
                  onCheckedChange={setEnableDemoData}
                />
              </div>
            </CardContent>
          </Card>

          <div className="space-y-4">
            <div className="text-sm text-muted-foreground">
              <p className="font-medium mb-2">Next Steps:</p>
              <ul className="space-y-1 list-disc list-inside">
                <li>Add your first students and staff members</li>
                <li>Create academic terms and class sections</li>
                <li>Set up fee structures and invoices</li>
                <li>Start taking attendance and recording grades</li>
              </ul>
            </div>

            <Button onClick={handleComplete} className="w-full" size="lg">
              Go to Dashboard
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
