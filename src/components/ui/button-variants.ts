/**
 * buttonVariants — compatibility shim
 *
 * Previously used class-variance-authority (CVA) to generate Tailwind class strings.
 * Now that Button is MUI-based, Tailwind class generation is no longer needed.
 *
 * This function is kept as a no-op so that consuming files (pagination.tsx, calendar.tsx,
 * tests, etc.) that import `buttonVariants` continue to compile without changes.
 * It returns an empty string; the actual styling is handled by MUI theme tokens.
 */

export interface ButtonVariantOptions {
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link" | "success" | "accent";
  size?: "default" | "sm" | "lg" | "icon";
}

export function buttonVariants(_options?: ButtonVariantOptions): string {
  return "";
}
