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
    default: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-100",
    success: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100",
    warning: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-100",
    danger: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-100",
    info: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100",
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