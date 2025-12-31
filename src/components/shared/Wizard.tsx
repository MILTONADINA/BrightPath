/**
 * Wizard Component
 * Standardized wizard/stepper component with progress and navigation
 */

import { ReactNode } from "react";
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
    <div className={cn("flex flex-col min-h-screen", className)}>
      {/* Progress Bar */}
      <div className="w-full bg-muted/30 sticky top-0 z-10">
        <Progress value={progress} className="h-1 rounded-none" />
      </div>

      {/* Header */}
      <header className="border-b bg-background/80 backdrop-blur-sm supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between max-w-7xl">
          <div className="flex items-center gap-4 flex-1 min-w-0">
            {canGoBack && onBack && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onBack}
                aria-label={COPY.actions.back}
                className="shrink-0 min-h-[44px] min-w-[44px] touch-manipulation"
              >
                <ArrowBackIcon className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
            <div className="min-w-0">
              <h1 className="text-xl font-semibold truncate">
                {currentStepData?.name || `Step ${currentStep + 1}`}
              </h1>
              {currentStepData?.description && (
                <p className="text-sm text-muted-foreground mt-1 truncate">
                  {currentStepData.description}
                </p>
              )}
            </div>
          </div>
          <div className="text-sm text-muted-foreground shrink-0">
            {COPY.onboarding.step} {currentStep + 1} {COPY.onboarding.of} {steps.length}
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 container mx-auto px-4 py-8 max-w-7xl">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t bg-muted/30 py-4">
        <div className="container mx-auto px-4 max-w-7xl">
          <div className="flex items-center justify-between gap-4">
            <div className="text-xs text-muted-foreground">
              {COPY.onboarding.progressSaved}
            </div>
            <div className="flex items-center gap-3">
              {showSkip && onSkip && (
                <Button
                  variant="ghost"
                  onClick={onSkip}
                  className="min-h-[44px] touch-manipulation"
                >
                  {COPY.onboarding.skipStep}
                </Button>
              )}
              {canGoBack && onBack && (
                <Button
                  variant="outline"
                  onClick={onBack}
                  className="min-h-[44px] touch-manipulation"
                >
                  <ArrowBackIcon className="mr-2 h-4 w-4" />
                  {COPY.actions.back}
                </Button>
              )}
              {canGoNext && onNext && (
                <Button
                  onClick={onNext}
                  className="min-h-[44px] touch-manipulation"
                >
                  {COPY.actions.next}
                  <ArrowForwardIcon className="ml-2 h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

