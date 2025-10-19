import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  text?: string;
  className?: string;
}

export function LoadingSpinner({ size = "md", text, className }: LoadingSpinnerProps) {
  const sizeClasses = {
    sm: "h-6 w-6 sm:h-5 sm:w-5",
    md: "h-12 w-12 sm:h-10 sm:w-10",
    lg: "h-16 w-16 sm:h-14 sm:w-14",
  };

  return (
    <div className={cn("flex flex-col items-center justify-center gap-4 sm:gap-3", className)}>
      <Loader2 className={cn("animate-spin text-primary", sizeClasses[size])} />
      {text && <p className="text-lg sm:text-base text-muted-foreground">{text}</p>}
    </div>
  );
}
