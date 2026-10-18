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
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/useToast";
import { Box } from "@mui/material";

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
  _className,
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
        void navigate("/dashboard"); // void: router navigation does not reject unhandled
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
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', display: 'flex', flexDirection: 'column' }}>
      {/* Progress Bar */}
      <Box sx={{ width: '100%', position: 'sticky', top: 0, zIndex: 10, bgcolor: 'action.selected' }}>
        <Progress value={progress} sx={{ height: 4, borderRadius: 0 }} />
      </Box>

      {/* Header */}
      <Box component="header" sx={{ borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Box sx={{ mx: 'auto', px: 2, py: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', maxWidth: '7xl' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            {showBack && onBack && (
              <Button
                variant="ghost"
                size="icon"
                onClick={onBack}
                aria-label="Go back"
              >
                <ArrowBackIcon sx={{ height: 16, width: 16 }} />
              </Button>
            )}
            <Box>
              <Box component="h1" sx={{ fontSize: '1.25rem', fontWeight: 600 }}>{title}</Box>
              {description && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{description}</Box>
              )}
            </Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Step {currentStep + 1} of {totalSteps}
            </Box>
            {onSaveAndContinueLater && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" aria-label="More options">
                    <MoreVertIcon sx={{ height: 16, width: 16 }} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => { void handleSaveAndContinueLater(); }}>
                    <SaveIcon sx={{ height: 16, width: 16, mr: 1 }} />
                    Save and Continue Later
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => { void navigate("/dashboard"); }}>
                    <LogoutIcon sx={{ height: 16, width: 16, mr: 1 }} />
                    Exit to Dashboard
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </Box>
        </Box>
      </Box>

      {/* Main Content */}
      <Box component="main" sx={{ flex: 1, mx: 'auto', px: 2, py: 4, maxWidth: '7xl', width: '100%' }}>
        {children}
      </Box>

      {/* Footer - Progress Status */}
      <Box component="footer" sx={{ borderTop: 1, borderColor: 'divider', py: 1.5, bgcolor: 'action.hover' }}>
        <Box sx={{ mx: 'auto', px: 2, maxWidth: '7xl' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              Your progress is saved automatically
            </Box>
            {onSaveAndContinueLater && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => { void handleSaveAndContinueLater(); }}
                sx={{ fontSize: '0.75rem' }}
              >
                <SaveIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                Save &amp; Continue Later
              </Button>
            )}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
