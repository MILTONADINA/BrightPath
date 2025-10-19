import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  text?: string;
  className?: string;
}

export function LoadingSpinner({ size = "md", text, className }: LoadingSpinnerProps) {
  const sizeClasses = {
    sm: "h-8 w-8 sm:h-5 sm:w-5",
    md: "h-14 w-14 sm:h-10 sm:w-10",
    lg: "h-20 w-20 sm:h-14 sm:w-14",
  };

  return (
    <div className={cn("flex flex-col items-center justify-center gap-5 sm:gap-3", className)}>
      <Loader2 className={cn("animate-spin text-primary", sizeClasses[size])} />
      {text && <p className="text-xl sm:text-base text-muted-foreground">{text}</p>}
    </div>
  );
}
