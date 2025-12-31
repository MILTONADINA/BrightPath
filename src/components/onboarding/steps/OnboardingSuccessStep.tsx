import { useState } from "react";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { prodConsole } from "@/lib/production-logger";
import { FeatureTour } from "@/components/onboarding/FeatureTour";
import type { OnboardingStepProps } from "@/types/onboarding";

export function OnboardingSuccessStep({ onNext }: OnboardingStepProps): JSX.Element {
  const [enableDemoData, setEnableDemoData] = useState(false);
  const [startTour, setStartTour] = useState(false);
  const navigate = useNavigate();

  const handleComplete = async (skipTour = false) => {
    if (enableDemoData) {
      // In production, trigger demo data creation
      prodConsole.log("Creating demo data...");
    }

    if (!skipTour && startTour) {
      // Tour will handle navigation
      return;
    }

    // CRITICAL: Call onNext() to mark onboarding as complete (sets completed_at)
    // The OnboardingFlow component will automatically navigate when completed_at is set
    // via its useEffect hook, so we don't need to navigate manually here
    if (onNext) {
      await onNext();
      // Wait a moment for the state update to propagate
      await new Promise(resolve => setTimeout(resolve, 500));
    } else {
      // Fallback: if onNext is not provided, navigate manually
      navigate("/dashboard");
    }
  };

  const handleStartTour = () => {
    setStartTour(true);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Card>
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="rounded-full bg-primary/10 p-6">
              <CheckCircleIcon className="h-16 w-16 text-primary" />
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
                <AutoAwesomeIcon className="h-4 w-4" />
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

            <div className="flex flex-col gap-2">
              <Button onClick={handleStartTour} variant="outline" className="w-full" size="lg">
                <PlayArrowIcon className="mr-2 h-4 w-4" />
                Take Guided Tour
              </Button>
              <Button onClick={() => handleComplete(true)} className="w-full" size="lg">
                Go to Dashboard
                <ArrowForwardIcon className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {startTour && (
        <FeatureTour
          steps={[
            {
              target: '[data-tour="dashboard"]',
              title: "Welcome to Your Dashboard",
              content: "This is your main control center. Here you'll see key metrics, recent activity, and quick actions.",
            },
            {
              target: '[data-tour="students"]',
              title: "Manage Students",
              content: "Add, view, and manage all your students. You can import in bulk or add individually.",
            },
            {
              target: '[data-tour="attendance"]',
              title: "Mark Attendance",
              content: "Take attendance quickly and easily. Works offline too!",
            },
            {
              target: '[data-tour="grades"]',
              title: "Enter Grades",
              content: "Record student grades and assessments. Grades go through verification before release.",
            },
            {
              target: '[data-tour="finance"]',
              title: "Manage Finances",
              content: "Create invoices, record payments, and track fee collection.",
            },
          ]}
          onComplete={() => handleComplete(true)}
          storageKey="onboarding-tour-completed"
        />
      )}
    </div>
  );
}
