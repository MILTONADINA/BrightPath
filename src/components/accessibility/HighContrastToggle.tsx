import { useState, useEffect } from "react";
import ContrastIcon from "@mui/icons-material/Contrast";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";

export function HighContrastToggle() {
  const [highContrast, setHighContrast] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    const saved = localStorage.getItem("high-contrast");
    if (saved === "true") {
      setHighContrast(true);
      document.documentElement.classList.add("high-contrast");
    }
  }, []);

  const toggleHighContrast = () => {
    const newValue = !highContrast;
    setHighContrast(newValue);
    
    if (newValue) {
      document.documentElement.classList.add("high-contrast");
      localStorage.setItem("high-contrast", "true");
      toast({
        title: "High Contrast Mode Enabled",
        description: "Colors have been adjusted for better visibility",
      });
    } else {
      document.documentElement.classList.remove("high-contrast");
      localStorage.setItem("high-contrast", "false");
      toast({
        title: "High Contrast Mode Disabled",
        description: "Default colors restored",
      });
    }
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggleHighContrast}
      aria-label={highContrast ? "Disable high contrast mode" : "Enable high contrast mode"}
      aria-pressed={highContrast}
      className="gap-2"
    >
      <ContrastIcon className="h-4 w-4" />
      <span className="hidden sm:inline">
        {highContrast ? "High Contrast On" : "High Contrast"}
      </span>
    </Button>
  );
}
