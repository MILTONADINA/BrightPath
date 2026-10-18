import { ReactNode } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { UseFormReturn, FieldValues } from "react-hook-form";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Form } from "@/components/ui/form";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Box } from "@mui/material";
import { guardAction, guardSubmit } from "./guardAction";

interface EntityDialogProps<TFormValues extends FieldValues> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  form: UseFormReturn<TFormValues>;
  onSubmit: (values: TFormValues) => void | Promise<void>;
  title: string;
  description?: string;
  children: ReactNode;
  submitLabel?: string;
  cancelLabel?: string;
  isSubmitting?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
}

export function EntityDialog<TFormValues extends FieldValues = FieldValues>({
  open,
  onOpenChange,
  form,
  onSubmit,
  title,
  description,
  children,
  submitLabel = "Save",
  cancelLabel = "Cancel",
  isSubmitting,
  size = "md",
}: EntityDialogProps<TFormValues>) {
  const sizeMaxWidths = {
    sm: '28rem',
    md: '42rem',
    lg: '56rem',
    xl: '72rem',
  };

  const submitForm = form.handleSubmit(guardSubmit(onSubmit));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: sizeMaxWidths[size] }}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        <Form {...form}>
          <Box component="form" onSubmit={(e) => { void submitForm(e); /* guardSubmit reports failures */ }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <ScrollArea sx={{ maxHeight: '60vh', pr: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {children}
              </Box>
            </ScrollArea>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
              >
                {cancelLabel}
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <CircularProgress size={16} sx={{ mr: 1 }} />}
                {submitLabel}
              </Button>
            </DialogFooter>
          </Box>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

// Confirmation dialog variant
interface ConfirmationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "destructive";
  isLoading?: boolean;
}

export function ConfirmationDialog({
  open,
  onOpenChange,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "default",
  isLoading,
}: ConfirmationDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={variant}
            onClick={guardAction(onConfirm)}
            disabled={isLoading}
          >
            {isLoading && <CircularProgress size={16} sx={{ mr: 1 }} />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// View-only dialog variant
interface ViewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  footer?: ReactNode;
}

export function ViewDialog({
  open,
  onOpenChange,
  title,
  children,
  size = "md",
  footer,
}: ViewDialogProps) {
  const sizeMaxWidths = {
    sm: '28rem',
    md: '42rem',
    lg: '56rem',
    xl: '72rem',
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: sizeMaxWidths[size] }}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <ScrollArea sx={{ maxHeight: '70vh' }}>
          {children}
        </ScrollArea>

        {footer && <DialogFooter>{footer}</DialogFooter>}
      </DialogContent>
    </Dialog>
  );
}

