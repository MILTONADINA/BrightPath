/**
 * ErrorSummary Component
 * Displays form errors at the top of forms with focus management
 * For keyboard and screen reader accessibility
 */

import { useEffect, useRef } from "react";
import Box from "@mui/material/Box";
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
      className={className}
      sx={{ mb: 3 }}
      role="alert"
      aria-live="polite"
      aria-atomic="true"
      tabIndex={-1}
    >
      <ErrorIcon sx={{ height: '1rem', width: '1rem' }} />
      <AlertTitle>{displayTitle}</AlertTitle>
      <AlertDescription>
        <Box component="ul" sx={{ listStyleType: 'disc', listStylePosition: 'inside', '& > * + *': { mt: 0.5 }, mt: 1 }}>
          {errors.map((error) => (
            <li key={error.field}>
              <Box
                component="a"
                href={`#${error.field}`}
                onClick={(e: React.MouseEvent) => {
                  e.preventDefault();
                  const field = document.getElementById(error.field);
                  if (field) {
                    field.focus();
                    field.scrollIntoView({ behavior: "smooth", block: "center" });
                  }
                ,  textDecoration: 'underline', '&:hover': { textDecoration: 'none' } }}
              >
                {error.message}
              </Box>
            </li>
          ))}
        </Box>
      </AlertDescription>
    </Alert>
  );
}
