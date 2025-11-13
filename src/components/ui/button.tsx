import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Button Variant Usage Guide:
 * 
 * - default: Primary actions (Submit, Save, Create, Sign Up)
 * - secondary: Secondary actions in context of primary (Cancel, Back)
 * - outline: Neutral actions, alternatives (View Details, Learn More)
 * - ghost: Minimal tertiary actions (Close, Dismiss, Icon buttons)
 * - link: Text-only actions (Read more, View all)
 * - destructive: Dangerous actions (Delete, Remove, Deactivate)
 * - success: Positive confirmations (Approve, Confirm, Accept)
 * - accent: Special calls-to-action (Upgrade, Get Started)
 */

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-3 sm:gap-2 whitespace-nowrap rounded-md text-lg sm:text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-6 sm:[&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // Primary action - most important
        default: "bg-primary text-primary-foreground hover:bg-primary-hover active:bg-primary-active shadow-sm hover:shadow-md",
        
        // Secondary action - less emphasis than primary
        secondary: "bg-secondary text-secondary-foreground hover:bg-muted border border-border",
        
        // Outlined - neutral alternative
        outline: "border-2 border-input bg-background hover:bg-muted hover:border-primary-outline transition-all",
        
        // Ghost - minimal emphasis
        ghost: "hover:bg-muted",
        
        // Link - text only
        link: "text-primary underline-offset-4 hover:underline hover:text-primary-hover",
        
        // Destructive - dangerous actions
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-sm hover:shadow-md",
        
        // Success - positive actions
        success: "bg-success text-success-foreground hover:bg-success/90 shadow-sm hover:shadow-md",
        
        // Accent - same as primary (single accent)
        accent: "bg-accent text-accent-foreground hover:bg-accent-hover active:scale-[0.98] shadow-sm hover:shadow-md",
      },
      size: {
        default: "h-14 sm:h-10 px-6 sm:px-4 py-3 sm:py-2 min-h-[56px] sm:min-h-[40px] touch-manipulation",
        sm: "h-12 sm:h-9 px-4 sm:px-3 text-base sm:text-sm min-h-[48px] sm:min-h-[36px] touch-manipulation",
        lg: "h-16 sm:h-12 px-10 sm:px-8 text-xl sm:text-base min-h-[64px] sm:min-h-[48px] touch-manipulation",
        icon: "h-14 w-14 sm:h-10 sm:w-10 min-h-[56px] sm:min-h-[40px] min-w-[56px] sm:min-w-[40px] touch-manipulation",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

// eslint-disable-next-line react-refresh/only-export-components
export { Button, buttonVariants };
