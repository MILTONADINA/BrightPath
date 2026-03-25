/**
 * Wizard Component
 * Standardized wizard/stepper component with progress and navigation
 */

import { ReactNode } from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { COPY } from "@/lib/constants/copy";

interface WizardStep {
  id: string;
  name: string;
  description?: string;
}

interface WizardProps {
  steps: WizardStep[];
  currentStep: number;
  onNext?: () => void;
  onBack?: () => void;
  onSkip?: () => void;
  canGoNext?: boolean;
  canGoBack?: boolean;
  showSkip?: boolean;
  children: ReactNode;
  className?: string;
}

export function Wizard({
  steps,
  currentStep,
  onNext,
  onBack,
  onSkip,
  canGoNext = true,
  canGoBack = true,
  showSkip = false,
  children,
  className,
}: WizardProps) {
  const progress = ((currentStep + 1) / steps.length) * 100;
  const currentStepData = steps[currentStep];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }} className={className}>
      {/* Progress Bar */}
      <Box sx={{ width: '100%', bgcolor: 'action.hover', position: 'sticky', top: 0, zIndex: 10 }}>
        <Progress value={progress} sx={{ height: 4, borderRadius: 0 }} />
      </Box>

      {/* Header */}
      <Box component="header" sx={{ borderBottom: 1, borderColor: 'divider', bgcolor: 'rgba(var(--background), 0.8)', backdropFilter: 'blur(4px)' }}>
        <Box sx={{ maxWidth: '80rem', mx: 'auto', px: 2, py: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flex: 1, minWidth: 0 }}>
            {canGoBack && onBack && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onBack}
                aria-label={COPY.actions.back}
                sx={{ flexShrink: 0, minHeight: '44px', minWidth: '44px', touchAction: 'manipulation' }}
              >
                <ArrowBackIcon sx={{ height: '1rem', width: '1rem' }} aria-hidden="true" />
              </Button>
            )}
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h6" sx={{ fontSize: '1.25rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {currentStepData?.name || `Step ${currentStep + 1}`}
              </Typography>
              {currentStepData?.description && (
                <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {currentStepData.description}
                </Typography>
              )}
            </Box>
          </Box>
          <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', flexShrink: 0 }}>
            {COPY.onboarding.step} {currentStep + 1} {COPY.onboarding.of} {steps.length}
          </Typography>
        </Box>
      </Box>

      {/* Content */}
      <Box component="main" sx={{ flex: 1, maxWidth: '80rem', mx: 'auto', px: 2, py: 4 }}>
        {children}
      </Box>

      {/* Footer */}
      <Box component="footer" sx={{ borderTop: 1, borderColor: 'divider', bgcolor: 'action.hover', py: 2 }}>
        <Box sx={{ maxWidth: '80rem', mx: 'auto', px: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
            <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              {COPY.onboarding.progressSaved}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              {showSkip && onSkip && (
                <Button
                  variant="ghost"
                  onClick={onSkip}
                  sx={{ minHeight: '44px', touchAction: 'manipulation' }}
                >
                  {COPY.onboarding.skipStep}
                </Button>
              )}
              {canGoBack && onBack && (
                <Button
                  variant="outline"
                  onClick={onBack}
                  sx={{ minHeight: '44px', touchAction: 'manipulation' }}
                >
                  <ArrowBackIcon sx={{ mr: 1, height: '1rem', width: '1rem' }} />
                  {COPY.actions.back}
                </Button>
              )}
              {canGoNext && onNext && (
                <Button
                  onClick={onNext}
                  sx={{ minHeight: '44px', touchAction: 'manipulation' }}
                >
                  {COPY.actions.next}
                  <ArrowForwardIcon sx={{ ml: 1, height: '1rem', width: '1rem' }} />
                </Button>
              )}
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
