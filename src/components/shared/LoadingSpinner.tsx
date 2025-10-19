import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  text?: string;
  className?: string;
}

export function LoadingSpinner({ size = "md", text, className }: LoadingSpinnerProps) {
  const sizeClasses = {
    sm: "h-5 w-5 sm:h-4 sm:w-4",
    md: "h-10 w-10 sm:h-8 sm:w-8",
    lg: "h-14 w-14 sm:h-12 sm:w-12",
  };

  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 sm:gap-2", className)}>
      <Loader2 className={cn("animate-spin text-primary", sizeClasses[size])} />
      {text && <p className="text-base sm:text-sm text-muted-foreground">{text}</p>}
    </div>
  );
}
