import { ReactNode } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { UseFormReturn, FieldValues } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Box } from "@mui/material";
import { guardSubmit } from "./guardAction";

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
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 4 }}>
            <CircularProgress size={32} sx={{ color: 'primary.main' }} />
            <Box component="span" sx={{ position: 'absolute', width: '1px', height: '1px', p: 0, m: '-1px', overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', borderWidth: 0 }}>Loading form...</Box>
          </Box>
        </CardContent>
      </Card>
    );
  }

  const submitForm = form.handleSubmit(guardSubmit(onSubmit));
  return (
    <Card className={className}>
      <Form {...form}>
        <form onSubmit={(e) => { void submitForm(e); /* guardSubmit reports failures */ }}>
          <CardHeader>
            <CardTitle>{title}</CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </CardHeader>

          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {children}
          </CardContent>

          <CardFooter sx={{ display: 'flex', flexDirection: { sm: 'row' }, justifyContent: 'space-between', gap: 1.5 }}>
            <Box sx={{ display: 'flex', gap: 1, width: { sm: 'auto' } }}>
              {onCancel && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onCancel}
                  disabled={isSubmitting}
                  sx={{ flex: { sm: 'none' } }}
                >
                  {cancelLabel}
                </Button>
              )}
              <Button
                type="submit"
                disabled={isSubmitting}
                sx={{ flex: { sm: 'none' } }}
              >
                {isSubmitting && <CircularProgress size={16} sx={{ mr: 1 }} />}
                {submitLabel}
              </Button>
            </Box>
            {footerActions && (
              <Box sx={{ display: 'flex', gap: 1, width: { sm: 'auto' }, ml: { sm: 'auto' } }}>
                {footerActions}
              </Box>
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
  const submitForm2 = form.handleSubmit(guardSubmit(onSubmit));
  return (
    <Form {...form}>
      <Box component="form" onSubmit={(e) => { void submitForm2(e); /* guardSubmit reports failures */ }} className={className} sx={{ '& > * + *': { mt: 2 } }}>
        {children}

        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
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
            {isSubmitting && <CircularProgress size={16} sx={{ mr: 1 }} />}
            {submitLabel}
          </Button>
        </Box>
      </Box>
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

  const submitForm3 = form.handleSubmit(guardSubmit(onSubmit));
  return (
    <Card className={className}>
      <Form {...form}>
        <form onSubmit={isLastStep ? (e) => { void submitForm3(e); /* guardSubmit reports failures */ } : (e) => { e.preventDefault(); onNext(); }}>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
              <CardTitle>{title}</CardTitle>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Step {currentStep + 1} of {totalSteps}
              </Box>
            </Box>
            {description && <CardDescription>{description}</CardDescription>}

            {/* Progress bar */}
            <Box sx={{ width: '100%', bgcolor: 'grey.100', borderRadius: '50%', height: 8, mt: 2 }}>
              <Box
                sx={{ bgcolor: 'primary.main', height: 8, borderRadius: '50%', transition: 'all 300ms', width: `${((currentStep + 1) / totalSteps) * 100}%` }}
                role="progressbar"
                aria-valuenow={(currentStep + 1) / totalSteps * 100}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Step ${currentStep + 1} of ${totalSteps}`}
              />
            </Box>
          </CardHeader>

          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {children}
          </CardContent>

          <CardFooter sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Button
              type="button"
              variant="outline"
              onClick={onBack}
              disabled={currentStep === 0 || isSubmitting}
            >
              Back
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <CircularProgress size={16} sx={{ mr: 1 }} />}
              {isLastStep ? "Submit" : "Next"}
            </Button>
          </CardFooter>
        </form>
      </Form>
    </Card>
  );
}

