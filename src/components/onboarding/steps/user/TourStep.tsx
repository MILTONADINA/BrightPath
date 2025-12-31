import { useState } from "react";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SkipNextIcon from "@mui/icons-material/SkipNext";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { OnboardingStepProps } from "@/types/onboarding";

const TOUR_STEPS = [
  {
    id: "dashboard",
    title: "Dashboard Overview",
    description: "Your central hub for grades, attendance, and announcements",
    icon: "📊",
  },
  {
    id: "grades",
    title: "View Grades",
    description: "Check your academic performance and assessment results",
    icon: "📝",
  },
  {
    id: "attendance",
    title: "Track Attendance",
    description: "Monitor your attendance record and get notifications",
    icon: "📅",
  },
  {
    id: "fees",
    title: "Manage Fees",
    description: "View invoices, make payments, and download receipts",
    icon: "💳",
  },
];

export function TourStep({ onSkip }: OnboardingStepProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [completed, setCompleted] = useState(false);
  const navigate = useNavigate();

  const handleNext = () => {
    if (currentStep < TOUR_STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      setCompleted(true);
    }
  };

  const handleComplete = () => {
    // Navigate based on user role (would be determined by profile)
    navigate("/dashboard");
  };

  if (completed) {
    return (
      <Card className="max-w-md mx-auto">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="rounded-full bg-primary/10 p-6">
              <CheckCircleIcon className="h-12 w-12 text-primary" />
            </div>
          </div>
          <CardTitle>You're All Set!</CardTitle>
          <CardDescription>
            You've completed the tour. Ready to get started?
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button onClick={handleComplete} className="w-full" size="lg">
            Go to Dashboard
            <ArrowForwardIcon className="ml-2 h-4 w-4" />
          </Button>
        </CardContent>
      </Card>
    );
  }

  const step = TOUR_STEPS[currentStep];

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between mb-2">
            <Badge variant="outline">
              Step {currentStep + 1} of {TOUR_STEPS.length}
            </Badge>
            {onSkip && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onSkip("Already familiar")}
              >
                <SkipNextIcon className="h-4 w-4 mr-2" />
                Skip Tour
              </Button>
            )}
          </div>
          <CardTitle className="flex items-center gap-3">
            <span className="text-4xl">{step.icon}</span>
            {step.title}
          </CardTitle>
          <CardDescription>{step.description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="aspect-video bg-muted rounded-lg flex items-center justify-center">
            <div className="text-center space-y-2">
              <div className="text-6xl">{step.icon}</div>
              <p className="text-sm text-muted-foreground">
                Interactive demo would be displayed here
              </p>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {TOUR_STEPS.map((s, index) => (
              <div
                key={s.id}
                className={`h-2 rounded-full ${
                  index <= currentStep ? "bg-primary" : "bg-muted"
                }`}
              />
            ))}
          </div>

          <div className="flex gap-2 justify-end">
            <Button onClick={handleNext} size="lg">
              {currentStep < TOUR_STEPS.length - 1 ? (
                <>
                  Next
                  <ArrowForwardIcon className="ml-2 h-4 w-4" />
                </>
              ) : (
                <>
                  Finish Tour
                  <CheckCircleIcon className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
          </div>

          {currentStep === 0 && (
            <div className="text-center">
              <p className="text-sm text-muted-foreground">
                💡 Tip: You can revisit this tour anytime from Settings
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
