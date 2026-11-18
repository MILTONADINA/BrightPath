/* eslint-disable react-refresh/only-export-components */
import { useState } from "react";
import React from "react";
import Typography from "@mui/material/Typography";
import { ZodSchema } from "zod";
import { validateWithErrors } from "@/lib/validations";
import { useToast } from "@/hooks/useToast";

/**
 * Hook for form validation with Zod schemas
 * Provides type-safe form handling with client-side validation
 */
export function useValidatedForm<T extends Record<string, unknown>>({
  schema,
  onSubmit,
  initialValues,
}: {
  schema: ZodSchema<T>;
  onSubmit: (data: T) => Promise<void> | void;
  initialValues?: Partial<T>;
}) {
  const { toast } = useToast();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [values, setValues] = useState<Partial<T>>(initialValues || {});

  const handleChange = (
    field: keyof T,
    value: T[keyof T]
  ) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    // Clear error for this field when user starts typing
    if (errors[field as string]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field as string];
        return newErrors;
      });
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();

    // Validate
    const result = validateWithErrors(schema, values);

    if (!result.success) {
      const errResult = result as { success: false; errors: Record<string, string> };
      setErrors(errResult.errors);
      toast({
        title: "Validation Error",
        description: "Please check the form for errors",
        variant: "destructive",
      });
      return;
    }

    // Submit
    setIsSubmitting(true);
    try {
      await onSubmit(result.data);
      setErrors({});
    } catch (error) {
      const message = error instanceof Error ? error.message : "Submission failed";
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const reset = () => {
    setValues(initialValues || {});
    setErrors({});
  };

  const getFieldError = (field: keyof T): string | undefined => {
    return errors[field as string];
  };

  const hasError = (field: keyof T): boolean => {
    return !!errors[field as string];
  };

  return {
    values,
    errors,
    isSubmitting,
    handleChange,
    handleSubmit,
    reset,
    getFieldError,
    hasError,
    setValues,
  };
}

/**
 * Helper component for displaying field errors
 * Accessible with role="alert" and aria-live for screen readers
 */
export function FieldError({ error, id }: { error?: string; id?: string }) {
  if (!error) return null;

  return (
    <Typography
      component="p"
      id={id}
      sx={{ fontSize: '0.875rem', color: 'error.main', fontWeight: 500, mt: 0.5 }}
      role="alert"
      aria-live="polite"
      aria-atomic="true"
    >
      {error}
    </Typography>
  );
}

/**
 * Helper to get input props for validated fields
 */
export function getValidatedInputProps<T extends Record<string, unknown>>(
  field: keyof T,
  form: ReturnType<typeof useValidatedForm<T>>
) {
  // Ensure value is always a string to prevent controlled/uncontrolled switching
  const fieldValue = form.values[field];
  const value = fieldValue != null ? String(fieldValue) : "";

  return {
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      form.handleChange(field, e.target.value as T[keyof T]);
    },
    error: form.hasError(field),
    "aria-invalid": form.hasError(field),
    "aria-describedby": form.hasError(field) ? `${String(field)}-error` : undefined,
  };
}
