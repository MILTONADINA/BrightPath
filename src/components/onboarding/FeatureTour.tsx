/* eslint-disable react-refresh/only-export-components */
import { useState, useEffect } from "react";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CloseIcon from "@mui/icons-material/Close";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useNavigate } from "react-router-dom";
import { Box } from "@mui/material";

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
      {/* Overlay — TODO: backdrop-blur-sm requires CSS backdrop-filter support; use a plain semi-transparent overlay as fallback */}
      <Box
        sx={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, zIndex: 50, bgcolor: 'background.paper', opacity: 0.8 }}
        onClick={handleSkip}
        aria-label="Feature tour overlay"
      />

      {/* Tour Card */}
      <Card
        sx={{ position: 'fixed', zIndex: 50, width: '100%', maxWidth: 'md', boxShadow: 3 }}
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
          <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
            <CardTitle id="tour-step-title" sx={{ fontSize: '1.125rem' }}>
              {step.title}
            </CardTitle>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleSkip}
              aria-label="Close tour"
            >
              <CloseIcon sx={{ height: 16, width: 16 }} />
            </Button>
          </Box>
        </CardHeader>

        <CardContent>
          <Box component="p" id="tour-step-content" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            {step.content}
          </Box>

          {step.action && (
            <Button
              variant="outline"
              onClick={step.action.onClick}
              sx={{ mt: 2, width: '100%' }}
            >
              {step.action.label}
            </Button>
          )}
        </CardContent>

        <CardFooter sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="outline"
              size="sm"
              onClick={handleBack}
              disabled={currentStep === 0}
              aria-label="Previous step"
            >
              <ChevronLeftIcon sx={{ height: 16, width: 16, mr: 0.5 }} />
              Back
            </Button>
            <Button
              size="sm"
              onClick={handleNext}
              aria-label={currentStep === steps.length - 1 ? "Finish tour" : "Next step"}
            >
              {currentStep === steps.length - 1 ? "Finish" : "Next"}
              {currentStep < steps.length - 1 && <ChevronRightIcon sx={{ height: 16, width: 16, ml: 0.5 }} />}
            </Button>
          </Box>

          <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            {currentStep + 1} / {steps.length}
          </Box>
        </CardFooter>
      </Card>
    </>
  );
}

// Predefined tours for different roles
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

