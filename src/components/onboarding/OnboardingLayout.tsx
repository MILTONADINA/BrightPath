import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

interface OnboardingLayoutProps {
  children: React.ReactNode;
  currentStep: number;
  totalSteps: number;
  title: string;
  description?: string;
  showBack?: boolean;
  onBack?: () => void;
  className?: string;
}

export function OnboardingLayout({
  children,
  currentStep,
  totalSteps,
  title,
  description,
  showBack = false,
  onBack,
  className,
}: OnboardingLayoutProps) {
  const progress = ((currentStep + 1) / totalSteps) * 100;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Progress Bar */}
      <div className="w-full bg-muted/30 sticky top-0 z-10">
        <Progress value={progress} className="h-1 rounded-none" />
      </div>

      {/* Header */}
      <header className="border-b bg-background/80 backdrop-blur-sm supports-[backdrop-filter]:bg-background/60">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between max-w-7xl">
          <div className="flex items-center gap-4">
            {showBack && onBack && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onBack}
                aria-label="Go back"
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            )}
            <div>
              <h1 className="text-xl font-semibold">{title}</h1>
              {description && (
                <p className="text-sm text-muted-foreground">{description}</p>
              )}
            </div>
          </div>
          <div className="text-sm text-muted-foreground">
            Step {currentStep + 1} of {totalSteps}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={cn("flex-1 container mx-auto px-4 py-8 max-w-7xl", className)}>
        {children}
      </main>

      {/* Footer - Optional Status */}
      <footer className="border-t bg-muted/30 py-3">
        <div className="container mx-auto px-4 max-w-7xl">
          <p className="text-xs text-muted-foreground text-center">
            Your progress is saved automatically
          </p>
        </div>
      </footer>
    </div>
  );
}
