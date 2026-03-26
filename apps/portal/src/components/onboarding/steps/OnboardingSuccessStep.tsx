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
import { Box } from "@mui/material";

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
    <Box sx={{ maxWidth: '2xl', mx: 'auto', display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Card>
        <CardHeader sx={{ textAlign: 'center' }}>
          <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
            <Box sx={{ borderRadius: '50%', p: 3, bgcolor: 'action.selected' }}>
              <CheckCircleIcon sx={{ height: 64, width: 64, color: 'primary.main' }} />
            </Box>
          </Box>
          <CardTitle sx={{ fontSize: '1.5rem' }}>Setup Complete!</CardTitle>
          <CardDescription>
            Your school management system is ready to use
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(3, 1fr)' }, textAlign: 'center' }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'primary.main' }}>✓</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Organization</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Basic setup complete</Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'primary.main' }}>✓</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Integrations</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Channels configured</Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'primary.main' }}>✓</Box>
              <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Policies</Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Defaults set</Box>
            </Box>
          </Box>

          <Card>
            <CardHeader>
              <CardTitle sx={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 1 }}>
                <AutoAwesomeIcon sx={{ height: 16, width: 16 }} />
                Demo Data (Optional)
              </CardTitle>
              <CardDescription>
                Get started faster with sample students, classes, and courses
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                  <Label htmlFor="demoData">Enable Demo Data</Label>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    Creates 20 students, 5 teachers, 3 classes, and 10 courses
                  </Box>
                </Box>
                <Switch
                  id="demoData"
                  checked={enableDemoData}
                  onCheckedChange={setEnableDemoData}
                />
              </Box>
            </CardContent>
          </Card>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              <Box component="p" sx={{ fontWeight: 500, mb: 1 }}>Next Steps:</Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, listStyleType: 'disc', listStylePosition: 'inside' }}>
                <li>Add your first students and staff members</li>
                <li>Create academic terms and class sections</li>
                <li>Set up fee structures and invoices</li>
                <li>Start taking attendance and recording grades</li>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Button onClick={handleStartTour} variant="outline" sx={{ width: '100%' }} size="lg">
                <PlayArrowIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Take Guided Tour
              </Button>
              <Button onClick={() => handleComplete(true)} sx={{ width: '100%' }} size="lg">
                Go to Dashboard
                <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
              </Button>
            </Box>
          </Box>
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
    </Box>
  );
}
