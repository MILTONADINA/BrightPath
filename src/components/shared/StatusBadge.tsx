import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface StatusBadgeProps {
  status: string;
  variant?: "default" | "success" | "warning" | "danger" | "info";
  size?: "sm" | "default" | "lg";
}

export function StatusBadge({ status, variant, size = "default" }: StatusBadgeProps) {
  const getVariant = () => {
    if (variant) return variant;

    const statusLower = status.toLowerCase();

    if (["active", "paid", "completed", "present", "approved"].includes(statusLower)) {
      return "success";
    }
    if (["pending", "partial", "late", "review"].includes(statusLower)) {
      return "warning";
    }
    if (["inactive", "overdue", "failed", "absent", "rejected"].includes(statusLower)) {
      return "danger";
    }

    return "default";
  };

  const variantClass = getVariant();

  const variantStyles = {
    default: "bg-muted text-muted-foreground",
    success: "bg-success-subtle text-success",
    warning: "bg-warning-subtle text-warning",
    danger: "bg-destructive-subtle text-destructive",
    info: "bg-primary-subtle text-primary",
  };

  const sizeStyles = {
    sm: "text-xs px-2 py-0.5",
    default: "text-sm px-2.5 py-0.5",
    lg: "text-base px-3 py-1",
  };

  return (
    <Badge
      className={cn(
        variantStyles[variantClass],
        sizeStyles[size],
        "font-medium"
      )}
    >
      {status}
    </Badge>
  );
}
