import MuiFormControl from "@mui/material/FormControl";
import MuiFormLabel from "@mui/material/FormLabel";
import MuiFormHelperText from "@mui/material/FormHelperText";
import Box from "@mui/material/Box";
import type { SxProps, Theme } from "@mui/material/styles";
import * as React from "react";
import {
  Controller,
  ControllerProps,
  FieldPath,
  FieldValues,
  FormProvider,
  useFormContext,
} from "react-hook-form";

// ── Form (root — wraps react-hook-form FormProvider) ─────────────────────────

export const Form = FormProvider;

// ── FormField context ─────────────────────────────────────────────────────────

type FormFieldContextValue<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>
> = { name: TName };

const FormFieldContext = React.createContext<FormFieldContextValue>(
  {} as FormFieldContextValue
);

export const FormField = <
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
  TTransformedValues extends FieldValues = TFieldValues
>(
  props: ControllerProps<TFieldValues, TName, TTransformedValues>
) => (
  <FormFieldContext.Provider value={{ name: props.name }}>
    <Controller {...props} />
  </FormFieldContext.Provider>
);

// ── FormItem context ──────────────────────────────────────────────────────────

type FormItemContextValue = { id: string };

const FormItemContext = React.createContext<FormItemContextValue>(
  {} as FormItemContextValue
);

// ── useFormField ──────────────────────────────────────────────────────────────

const useFormField = () => {
  const fieldContext = React.useContext(FormFieldContext);
  const itemContext = React.useContext(FormItemContext);
  const { getFieldState, formState } = useFormContext();

  const fieldState = getFieldState(fieldContext.name, formState);

  if (!fieldContext) {
    throw new Error("useFormField must be used inside a <FormField>");
  }

  const { id } = itemContext;

  return {
    id,
    name: fieldContext.name,
    formItemId: `${id}-form-item`,
    formDescriptionId: `${id}-form-item-description`,
    formMessageId: `${id}-form-item-message`,
    ...fieldState,
  };
};

// ── FormItem ──────────────────────────────────────────────────────────────────

export interface FormItemProps
  extends React.ComponentPropsWithoutRef<typeof MuiFormControl> {
  className?: string;
}

export const FormItem = React.forwardRef<HTMLDivElement, FormItemProps>(
  ({ children, className, ...props }, ref) => {
    const id = React.useId();

    return (
      <FormItemContext.Provider value={{ id }}>
        <MuiFormControl
          ref={ref}
          fullWidth
          className={className}
          sx={{ mb: 2 }}
          {...props}
        >
          {children}
        </MuiFormControl>
      </FormItemContext.Provider>
    );
  }
);

FormItem.displayName = "FormItem";

// ── FormLabel ─────────────────────────────────────────────────────────────────

export interface FormLabelProps extends React.ComponentPropsWithoutRef<typeof MuiFormLabel> {
  className?: string;
}

export const FormLabel = React.forwardRef<HTMLLabelElement, FormLabelProps>(
  ({ className, ...props }, ref) => {
    const { error, formItemId } = useFormField();

    return (
      <MuiFormLabel
        ref={ref}
        htmlFor={formItemId}
        error={!!error}
        className={className}
        {...props}
      />
    );
  }
);

FormLabel.displayName = "FormLabel";

// ── FormControl ───────────────────────────────────────────────────────────────

export const FormControl = React.forwardRef<
  HTMLDivElement,
  { children: React.ReactNode; className?: string }
>(({ children, className, ...props }, ref) => {
  const { error, formItemId, formDescriptionId, formMessageId } = useFormField();

  return (
    <Box
      ref={ref}
      className={className}
      aria-describedby={
        !error ? formDescriptionId : `${formDescriptionId} ${formMessageId}`
      }
      aria-invalid={!!error}
      {...props}
    >
      {React.Children.map(children, (child) => {
        if (React.isValidElement(child)) {
          return React.cloneElement(
            child as React.ReactElement<{ id?: string }>,
            { id: formItemId }
          );
        }
        return child;
      })}
    </Box>
  );
});

FormControl.displayName = "FormControl";

// ── FormDescription ───────────────────────────────────────────────────────────

export interface FormDescriptionProps {
  children: React.ReactNode;
  className?: string;
  sx?: SxProps<Theme>;
}

export const FormDescription = React.forwardRef<
  HTMLParagraphElement,
  FormDescriptionProps
>(({ children, className, sx, ...props }, ref) => {
  const { formDescriptionId } = useFormField();

  return (
    <MuiFormHelperText
      ref={ref}
      id={formDescriptionId}
      className={className}
      sx={sx}
      {...props}
    >
      {children}
    </MuiFormHelperText>
  );
});

FormDescription.displayName = "FormDescription";

// ── FormMessage ───────────────────────────────────────────────────────────────

export interface FormMessageProps
  extends React.ComponentPropsWithoutRef<typeof MuiFormHelperText> {
  className?: string;
}

export const FormMessage = React.forwardRef<HTMLParagraphElement, FormMessageProps>(
  ({ children, className, ...props }, ref) => {
    const { error, formMessageId } = useFormField();
    const body = error ? String(error?.message ?? error) : children;

    if (!body) return null;

    return (
      <MuiFormHelperText
        ref={ref}
        id={formMessageId}
        error
        role="alert"
        aria-live="assertive"
        className={className}
        {...props}
      >
        {body}
      </MuiFormHelperText>
    );
  }
);

FormMessage.displayName = "FormMessage";
