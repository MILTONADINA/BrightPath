/**
 * ErrorSummary Component
 * Displays form errors at the top of forms with focus management
 * For keyboard and screen reader accessibility
 */

import { useEffect, useRef } from "react";
import ErrorIcon from "@mui/icons-material/Error";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { useTranslation } from "react-i18next";

interface FormError {
  field: string;
  message: string;
}

interface ErrorSummaryProps {
  errors: FormError[];
  title?: string;
  className?: string;
}

export function ErrorSummary({ errors, title, className }: ErrorSummaryProps) {
  const { t } = useTranslation();
  const displayTitle = title || t("errors.validation.fixFollowingErrors");
  const summaryRef = useRef<HTMLDivElement>(null);

  // Focus the error summary when errors are present
  useEffect(() => {
    if (errors.length > 0 && summaryRef.current) {
      // Small delay to ensure DOM is updated
      const timeoutId = setTimeout(() => {
        summaryRef.current?.focus();
      }, 100);
      return () => clearTimeout(timeoutId);
    }
  }, [errors.length]);

  if (errors.length === 0) {
    return null;
  }

  return (
    <Alert
      ref={summaryRef}
      variant="destructive"
      className={cn("mb-6", className)}
      role="alert"
      aria-live="polite"
      aria-atomic="true"
      tabIndex={-1}
    >
      <ErrorIcon className="h-4 w-4" />
      <AlertTitle>{displayTitle}</AlertTitle>
      <AlertDescription>
        <ul className="list-disc list-inside space-y-1 mt-2">
          {errors.map((error, index) => (
            <li key={index}>
              <a
                href={`#${error.field}`}
                onClick={(e) => {
                  e.preventDefault();
                  const field = document.getElementById(error.field);
                  if (field) {
                    field.focus();
                    field.scrollIntoView({ behavior: "smooth", block: "center" });
                  }
                }}
                className="underline hover:no-underline"
              >
                {error.message}
              </a>
            </li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}

