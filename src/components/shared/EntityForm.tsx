import { ReactNode } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { UseFormReturn, FieldValues } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

interface EntityFormProps<TFormValues extends FieldValues> {
  form: UseFormReturn<TFormValues>;
  onSubmit: (values: TFormValues) => void | Promise<void>;
  title: string;
  description?: string;
  children: ReactNode;
  submitLabel?: string;
  cancelLabel?: string;
  onCancel?: () => void;
  isLoading?: boolean;
  isSubmitting?: boolean;
  className?: string;
  footerActions?: ReactNode;
}

export function EntityForm<TFormValues extends FieldValues = FieldValues>({
  form,
  onSubmit,
  title,
  description,
  children,
  submitLabel = "Save",
  cancelLabel = "Cancel",
  onCancel,
  isLoading,
  isSubmitting,
  className = "",
  footerActions,
}: EntityFormProps<TFormValues>) {
  if (isLoading) {
    return (
      <Card className={className}>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center py-8">
            <CircularProgress className="h-8 w-8 animate-spin text-primary" />
            <span className="sr-only">Loading form...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <CardHeader>
            <CardTitle>{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </CardHeader>

          <CardContent className="space-y-4">
            {children}
          </CardContent>

          <CardFooter className="flex flex-col sm:flex-row justify-between gap-3">
            <div className="flex gap-2 w-full sm:w-auto">
              {onCancel && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onCancel}
                  disabled={isSubmitting}
                  className="flex-1 sm:flex-none"
                >
                  {cancelLabel}
                </Button>
              )}
              <Button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 sm:flex-none"
              >
                {isSubmitting && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                {submitLabel}
              </Button>
            </div>
            {footerActions && (
              <div className="flex gap-2 w-full sm:w-auto sm:ml-auto">
                {footerActions}
              </div>
            )}
          </CardFooter>
        </form>
      </Form>
    </Card>
  );
}

// Specialized form variants
interface InlineFormProps<TFormValues extends FieldValues> extends Omit<EntityFormProps<TFormValues>, 'title' | 'description'> {
  title?: string;
  description?: string;
}

export function InlineEntityForm<TFormValues extends FieldValues = FieldValues>({
  form,
  onSubmit,
  children,
  submitLabel = "Save",
  cancelLabel = "Cancel",
  onCancel,
  isSubmitting,
  className = "",
}: InlineFormProps<TFormValues>) {
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className={`space-y-4 ${className}`}>
        {children}

        <div className="flex gap-2 justify-end">
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isSubmitting}
            >
              {cancelLabel}
            </Button>
          )}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
            {submitLabel}
          </Button>
        </div>
      </form>
    </Form>
  );
}

// Multi-step form wrapper
interface MultiStepFormProps<TFormValues extends FieldValues> {
  form: UseFormReturn<TFormValues>;
  currentStep: number;
  totalSteps: number;
  onNext: () => void;
  onBack?: () => void;
  onSubmit: (values: TFormValues) => void | Promise<void>;
  children: ReactNode;
  title: string;
  description?: string;
  isSubmitting?: boolean;
  className?: string;
}

export function MultiStepEntityForm<TFormValues extends FieldValues = FieldValues>({
  form,
  currentStep,
  totalSteps,
  onNext,
  onBack,
  onSubmit,
  children,
  title,
  description,
  isSubmitting,
  className = "",
}: MultiStepFormProps<TFormValues>) {
  const isLastStep = currentStep === totalSteps - 1;

  return (
    <Card className={className}>
      <Form {...form}>
        <form onSubmit={isLastStep ? form.handleSubmit(onSubmit) : (e) => { e.preventDefault(); onNext(); }}>
          <CardHeader>
            <div className="flex items-center justify-between mb-2">
              <CardTitle>{title}</CardTitle>
              <span className="text-sm text-muted-foreground">
                Step {currentStep + 1} of {totalSteps}
              </span>
            </div>
            {description && <CardDescription>{description}</CardDescription>}

            {/* Progress bar */}
            <div className="w-full bg-muted rounded-full h-2 mt-4">
              <div
                className="bg-primary h-2 rounded-full transition-all duration-300"
                style={{ width: `${((currentStep + 1) / totalSteps) * 100}%` }}
                role="progressbar"
                aria-valuenow={(currentStep + 1) / totalSteps * 100}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Step ${currentStep + 1} of ${totalSteps}`}
              />
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {children}
          </CardContent>

          <CardFooter className="flex justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={onBack}
              disabled={currentStep === 0 || isSubmitting}
            >
              Back
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
              {isLastStep ? "Submit" : "Next"}
            </Button>
          </CardFooter>
        </form>
      </Form>
    </Card>
  );
}

