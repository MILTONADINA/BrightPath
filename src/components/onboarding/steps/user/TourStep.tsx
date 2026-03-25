import { useState } from "react";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import SkipNextIcon from "@mui/icons-material/SkipNext";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { OnboardingStepProps } from "@/types/onboarding";
import { Box } from "@mui/material";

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
      <Card sx={{ maxWidth: 'md', mx: 'auto' }}>
        <CardHeader sx={{ textAlign: 'center' }}>
          <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
            <Box sx={{ borderRadius: '50%', p: 3, bgcolor: 'action.selected' }}>
              <CheckCircleIcon sx={{ height: 48, width: 48, color: 'primary.main' }} />
            </Box>
          </Box>
          <CardTitle>You're All Set!</CardTitle>
          <CardDescription>
            You've completed the tour. Ready to get started?
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Button onClick={handleComplete} sx={{ width: '100%' }} size="lg">
            Go to Dashboard
            <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
          </Button>
        </CardContent>
      </Card>
    );
  }

  const step = TOUR_STEPS[currentStep];

  return (
    <Box sx={{ maxWidth: '2xl', mx: 'auto', display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Badge variant="outline">
              Step {currentStep + 1} of {TOUR_STEPS.length}
            </Badge>
            {onSkip && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onSkip("Already familiar")}
              >
                <SkipNextIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Skip Tour
              </Button>
            )}
          </Box>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box component="span" sx={{ fontSize: '2.25rem' }}>{step.icon}</Box>
            {step.title}
          </CardTitle>
          <CardDescription>{step.description}</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* TODO: aspect-video requires CSS aspect-ratio: 16/9 — use style prop or sx aspectRatio when supported */}
          <Box sx={{ bgcolor: 'grey.100', borderRadius: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', aspectRatio: '16/9' }}>
            <Box sx={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ fontSize: '3.75rem' }}>{step.icon}</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Interactive demo would be displayed here
              </Box>
            </Box>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1 }}>
            {TOUR_STEPS.map((s, index) => (
              <Box
                key={s.id}
                sx={{ height: 8, borderRadius: '9999px', bgcolor: index <= currentStep ? 'primary.main' : 'action.disabledBackground' }}
              />
            ))}
          </Box>

          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
            <Button onClick={handleNext} size="lg">
              {currentStep < TOUR_STEPS.length - 1 ? (
                <>
                  Next
                  <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
                </>
              ) : (
                <>
                  Finish Tour
                  <CheckCircleIcon sx={{ ml: 1, height: 16, width: 16 }} />
                </>
              )}
            </Button>
          </Box>

          {currentStep === 0 && (
            <Box sx={{ textAlign: 'center' }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                💡 Tip: You can revisit this tour anytime from Settings
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
