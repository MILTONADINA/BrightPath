import { cn } from "@/lib/utils";
import CircularProgress from "@mui/material/CircularProgress";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  text?: string;
  className?: string;
  fullScreen?: boolean;
}

export function LoadingSpinner({ size = "md", text, className, fullScreen }: LoadingSpinnerProps) {
  const sizeClasses = {
    sm: "h-8 w-8 sm:h-5 sm:w-5",
    md: "h-14 w-14 sm:h-10 sm:w-10",
    lg: "h-20 w-20 sm:h-14 sm:w-14",
  };

  const loadingText = text || "Loading...";

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-5 sm:gap-3",
        fullScreen && "fixed inset-0 bg-background/80 backdrop-blur-sm z-50",
        className
      )}
      role="status"
      aria-live="polite"
      aria-label={loadingText}
    >
      <CircularProgress
        className={cn("animate-spin text-primary", sizeClasses[size])}
        aria-hidden="true"
      />
      {text && (
        <p className="text-xl sm:text-base text-muted-foreground" aria-hidden="false">
          {text}
        </p>
      )}
      {!text && <span className="sr-only">{loadingText}</span>}
    </div>
  );
}
