import { useEntitlements } from "@/hooks/useEntitlements";
import { ReactNode } from "react";

interface PlanGateProps {
  /** The plan required to view the content. */
  plan: "free" | "pro" | "premium";
  /** The content to render if the user has the required plan. */
  children: ReactNode;
  /** An optional fallback component to render if the user does not have the plan. */
  fallback?: ReactNode;
}

/**
 * A component that conditionally renders its children based on the user's current subscription plan.
 */
export function PlanGate({ plan, children, fallback = null }: PlanGateProps) {
  const { hasPlan } = useEntitlements();

  if (hasPlan(plan)) {
    return <>{children}</>;
  }

  return <>{fallback}</>;
}
