import { Progress } from "@/components/ui/progress";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import LogoutIcon from "@mui/icons-material/Logout";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import SaveIcon from "@mui/icons-material/Save";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";

interface OnboardingLayoutProps {
  children: React.ReactNode;
  currentStep: number;
  totalSteps: number;
  title: string;
  description?: string;
  showBack?: boolean;
  onBack?: () => void;
  onSaveAndContinueLater?: () => Promise<void>;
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
  onSaveAndContinueLater,
  className,
}: OnboardingLayoutProps) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const progress = ((currentStep + 1) / totalSteps) * 100;

  const handleSaveAndContinueLater = async () => {
    if (onSaveAndContinueLater) {
      try {
        await onSaveAndContinueLater();
        toast({
          title: "Progress saved",
          description: "Your onboarding progress has been saved. You can continue later from your dashboard.",
        });
        navigate("/dashboard");
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error("Failed to save onboarding progress:", error);
        toast({
          title: "Error",
          description: "Failed to save progress. Please try again.",
          variant: "destructive",
        });
      }
    }
  };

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
                <ArrowBackIcon className="h-4 w-4" />
              </Button>
            )}
            <div>
              <h1 className="text-xl font-semibold">{title}</h1>
              {description && (
                <p className="text-sm text-muted-foreground">{description}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-sm text-muted-foreground">
              Step {currentStep + 1} of {totalSteps}
            </div>
            {onSaveAndContinueLater && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="More options">
                    <MoreVertIcon className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={handleSaveAndContinueLater}>
                    <SaveIcon className="h-4 w-4 mr-2" />
                    Save and Continue Later
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/dashboard")}>
                    <LogoutIcon className="h-4 w-4 mr-2" />
                    Exit to Dashboard
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={cn("flex-1 container mx-auto px-4 py-8 max-w-7xl", className)}>
        {children}
      </main>

      {/* Footer - Progress Status */}
      <footer className="border-t bg-muted/30 py-3">
        <div className="container mx-auto px-4 max-w-7xl">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              Your progress is saved automatically
            </p>
            {onSaveAndContinueLater && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSaveAndContinueLater}
                className="text-xs"
              >
                <SaveIcon className="h-3 w-3 mr-1" />
                Save & Continue Later
              </Button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
