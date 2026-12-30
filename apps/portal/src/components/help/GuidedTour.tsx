/**
 * Guided Tour Component
 * Interactive walkthrough for first-time users
 * Matches specification: Guided tour for first-time users
 */

import { useState, useEffect } from 'react';
import { browserStore, type TourPreferenceKey } from '@/lib/auth/durable-auth-storage';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Box } from '@mui/material';

interface TourStep {
  id: string;
  title: string;
  description: string;
  target?: string; // CSS selector for element to highlight
  position?: 'top' | 'bottom' | 'left' | 'right' | 'center';
  action?: () => void; // Action to perform before showing step
}

interface GuidedTourProps {
  steps: TourStep[];
  storageKey?: TourPreferenceKey;
  onComplete?: () => void;
  onSkip?: () => void;
}

export function GuidedTour({
  steps,
  storageKey = 'guided-tour-completed',
  onComplete,
  onSkip,
}: GuidedTourProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());

  useEffect(() => {
    // Check if tour was already completed
    const completed = browserStore.tour(storageKey).getItem();
    if (completed === 'true') {
      return;
    }

    // Show tour after a short delay
    const timer = setTimeout(() => {
      setIsOpen(true);
    }, 1000);

    return () => clearTimeout(timer);
  }, [storageKey]);

  const currentStepData = steps[currentStep];
  const progress = ((currentStep + 1) / steps.length) * 100;

  const handleNext = () => {
    if (currentStepData?.action) {
      currentStepData.action();
    }

    setCompletedSteps((prev) => new Set(prev).add(currentStep));

    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrevious = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSkip = () => {
    browserStore.tour(storageKey).setItem('true');
    setIsOpen(false);
    if (onSkip) {
      onSkip();
    }
  };

  const handleComplete = () => {
    browserStore.tour(storageKey).setItem('true');
    setIsOpen(false);
    if (onComplete) {
      onComplete();
    }
  };

  if (!isOpen || !currentStepData) return null;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent>
        <DialogHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <DialogTitle>{currentStepData.title}</DialogTitle>
            <Badge variant="outline" sx={{ fontSize: '0.75rem' }}>
              Step {currentStep + 1} of {steps.length}
            </Badge>
          </Box>
          <DialogDescription>{currentStepData.description}</DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          <Progress value={progress} sx={{ height: 8 }} />

          {steps.map((step, index) => (
            <div key={step.id}>
              {completedSteps.has(index) || index < currentStep ? (
                <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              ) : (
                <Box
                  sx={{
                    height: 16,
                    width: 16,
                    borderRadius: '50%',
                    border: '2px solid',
                    borderColor: 'text.secondary',
                  }}
                />
              )}
              <span>{step.title}</span>
            </div>
          ))}
        </Box>

        <DialogFooter
          sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Button variant="ghost" onClick={handleSkip}>
            Skip Tour
          </Button>
          <Box sx={{ display: 'flex', gap: 1 }}>
            {currentStep > 0 && (
              <Button variant="outline" onClick={handlePrevious}>
                <ArrowBackIcon sx={{ height: 16, width: 16, mr: 1 }} />
                Previous
              </Button>
            )}
            <Button onClick={handleNext}>
              {currentStep < steps.length - 1 ? (
                <>
                  Next
                  <ArrowForwardIcon sx={{ height: 16, width: 16, ml: 1 }} />
                </>
              ) : (
                'Complete'
              )}
            </Button>
          </Box>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
