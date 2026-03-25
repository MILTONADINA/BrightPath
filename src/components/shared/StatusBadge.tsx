import { Badge } from "@/components/ui/badge";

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

  const variantSx = {
    default: { bgcolor: 'action.hover', color: 'text.secondary' },
    success: { bgcolor: 'success.light', color: 'success.dark' },
    warning: { bgcolor: 'warning.light', color: 'warning.dark' },
    danger: { bgcolor: 'error.light', color: 'error.dark' },
    info: { bgcolor: 'primary.light', color: 'primary.dark' },
  };

  const sizeSx = {
    sm: { fontSize: '0.75rem', px: 1, py: 0.25 },
    default: { fontSize: '0.875rem', px: 1.25, py: 0.25 },
    lg: { fontSize: '1rem', px: 1.5, py: 0.5 },
  };

  return (
    <Badge
      sx={{ fontWeight: 500, ...variantSx[variantClass], ...sizeSx[size] }}
    >
      {status}
    </Badge>
  );
}
