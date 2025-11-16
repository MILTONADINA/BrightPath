/* eslint-disable react-refresh/only-export-components */
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface TourStep {
  title: string;
  content: string;
  target?: string; // CSS selector for highlighted element
  action?: {
    label: string;
    onClick: () => void;
  };
}

interface FeatureTourProps {
  steps: TourStep[];
  onComplete: () => void;
  storageKey?: string;
}

export function FeatureTour({ steps, onComplete, storageKey = "feature-tour-completed" }: FeatureTourProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [highlightedElement, setHighlightedElement] = useState<HTMLElement | null>(null);

  useEffect(() => {
    // Check if user has completed tour
    const hasCompletedTour = localStorage.getItem(storageKey);
    if (!hasCompletedTour) {
      setIsVisible(true);
    }
  }, [storageKey]);

  useEffect(() => {
    if (isVisible && steps[currentStep].target) {
      // Highlight target element
      const element = document.querySelector(steps[currentStep].target!) as HTMLElement;
      if (element) {
        setHighlightedElement(element);
        element.scrollIntoView({ behavior: 'smooth', block: 'center' });

        // Add highlight class
        element.classList.add('feature-tour-highlight');

        return () => {
          element.classList.remove('feature-tour-highlight');
        };
      }
    }
  }, [currentStep, isVisible, steps]);

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSkip = () => {
    handleComplete();
  };

  const handleComplete = () => {
    localStorage.setItem(storageKey, 'true');
    setIsVisible(false);
    onComplete();
  };

  if (!isVisible) return null;

  const step = steps[currentStep];

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50"
        onClick={handleSkip}
        aria-label="Feature tour overlay"
      />

      {/* Tour Card */}
      <Card
        className="fixed z-50 w-full max-w-md shadow-lg"
        style={{
          top: highlightedElement
            ? `${highlightedElement.getBoundingClientRect().bottom + 20}px`
            : '50%',
          left: '50%',
          transform: highlightedElement ? 'translateX(-50%)' : 'translate(-50%, -50%)',
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-step-title"
        aria-describedby="tour-step-content"
      >
        <CardHeader>
          <div className="flex items-start justify-between">
            <CardTitle id="tour-step-title" className="text-lg">
              {step.title}
            </CardTitle>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleSkip}
              aria-label="Close tour"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          <p id="tour-step-content" className="text-sm text-muted-foreground">
            {step.content}
          </p>

          {step.action && (
            <Button
              variant="outline"
              onClick={step.action.onClick}
              className="mt-4 w-full"
            >
              {step.action.label}
            </Button>
          )}
        </CardContent>

        <CardFooter className="flex items-center justify-between">
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleBack}
              disabled={currentStep === 0}
              aria-label="Previous step"
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Back
            </Button>
            <Button
              size="sm"
              onClick={handleNext}
              aria-label={currentStep === steps.length - 1 ? "Finish tour" : "Next step"}
            >
              {currentStep === steps.length - 1 ? "Finish" : "Next"}
              {currentStep < steps.length - 1 && <ChevronRight className="h-4 w-4 ml-1" />}
            </Button>
          </div>

          <div className="text-sm text-muted-foreground">
            {currentStep + 1} / {steps.length}
          </div>
        </CardFooter>
      </Card>
    </>
  );
}

// Predefined tours for different roles
// eslint-disable-next-line react-refresh/only-export-components
export function useTeacherTour() {
  const navigate = useNavigate();

  const steps: TourStep[] = [
    {
      title: "Welcome to SchoolHub!",
      content: "Let's take a quick tour of the key features you'll use as a teacher.",
    },
    {
      title: "Your Dashboard",
      content: "Here you'll see an overview of your classes, upcoming sessions, and recent activity.",
      target: "#dashboard-stats",
    },
    {
      title: "Mark Attendance",
      content: "Quickly mark attendance for your classes. You can mark individual students or the entire class at once.",
      action: {
        label: "Go to Attendance",
        onClick: () => navigate('/attendance'),
      },
    },
    {
      title: "Enter Grades",
      content: "Enter and submit grades for your assessments. Grades go through a verification workflow before being released to students.",
      action: {
        label: "View Grades",
        onClick: () => navigate('/grades'),
      },
    },
    {
      title: "Communicate",
      content: "Send messages to students and parents directly from the platform. Use templates for common communications.",
      action: {
        label: "Open Messages",
        onClick: () => navigate('/communication'),
      },
    },
    {
      title: "You're All Set!",
      content: "You can always access help resources from the menu or use Cmd+K to quickly navigate anywhere.",
    },
  ];

  return steps;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStudentTour() {
  const navigate = useNavigate();

  const steps: TourStep[] = [
    {
      title: "Welcome!",
      content: "Here's a quick tour to help you get started with SchoolHub.",
    },
    {
      title: "Your Dashboard",
      content: "Your dashboard shows your schedule, upcoming assignments, and recent announcements.",
    },
    {
      title: "View Grades",
      content: "Check your grades and academic progress. Grades are released by your teachers after verification.",
      action: {
        label: "View My Grades",
        onClick: () => navigate('/grades'),
      },
    },
    {
      title: "Check Attendance",
      content: "Monitor your attendance record. Maintain good attendance for academic success!",
      action: {
        label: "View Attendance",
        onClick: () => navigate('/attendance'),
      },
    },
    {
      title: "Fee Payments",
      content: "View your fee balance and make payments using M-Pesa or other methods.",
      action: {
        label: "View Fees",
        onClick: () => navigate('/fees'),
      },
    },
    {
      title: "Ready to Go!",
      content: "Explore the platform and don't hesitate to ask your teachers if you need help.",
    },
  ];

  return steps;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useParentTour() {
  const navigate = useNavigate();

  const steps: TourStep[] = [
    {
      title: "Welcome, Parent/Guardian!",
      content: "Let's show you how to stay connected with your child's education.",
    },
    {
      title: "Your Children",
      content: "View all your children's information in one place. Switch between children easily.",
    },
    {
      title: "Academic Progress",
      content: "Monitor your child's grades, attendance, and overall academic performance.",
      action: {
        label: "View Grades",
        onClick: () => navigate('/child/grades'),
      },
    },
    {
      title: "Fee Management",
      content: "View fee statements and make payments directly from the portal. Payment history is always available.",
      action: {
        label: "View Fees",
        onClick: () => navigate('/fees'),
      },
    },
    {
      title: "Communication",
      content: "Receive announcements from teachers and school administration. You can also send messages when needed.",
      action: {
        label: "View Messages",
        onClick: () => navigate('/communication'),
      },
    },
    {
      title: "All Set!",
      content: "You're ready to stay connected with your child's education journey.",
    },
  ];

  return steps;
}

// Add to global CSS for highlighting
// .feature-tour-highlight {
//   position: relative;
//   z-index: 51;
//   box-shadow: 0 0 0 4px hsl(var(--primary)), 0 0 0 9999px rgba(0, 0, 0, 0.5);
//   border-radius: 0.5rem;
// }

