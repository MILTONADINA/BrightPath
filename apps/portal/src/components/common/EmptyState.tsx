import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import type { SvgIconComponent } from "@mui/icons-material";

interface EmptyStateProps {
  /** MUI icon component (e.g. InboxIcon) */
  icon: SvgIconComponent;
  /** Primary heading */
  title: string;
  /** Supporting description */
  description: string;
  /** Label for the optional action button */
  actionLabel?: string;
  /** Handler for the optional action button */
  onAction?: () => void;
}

/**
 * Reusable empty-state placeholder for pages / sections with no data.
 *
 * Usage:
 *   <EmptyState
 *     icon={SchoolIcon}
 *     title="No students yet"
 *     description="Add your first student to get started."
 *     actionLabel="Add Student"
 *     onAction={() => navigate("/portal/students/new")}
 *   />
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        py: 8,
        px: 3,
        textAlign: "center",
      }}
    >
      <Icon
        sx={{
          fontSize: 56,
          color: "text.disabled",
          mb: 2,
        }}
      />
      <Typography
        variant="h6"
        sx={{ fontWeight: 600, color: "text.primary", mb: 1 }}
      >
        {title}
      </Typography>
      <Typography
        variant="body2"
        sx={{ color: "text.secondary", maxWidth: 360, mb: actionLabel ? 3 : 0 }}
      >
        {description}
      </Typography>
      {actionLabel && onAction && (
        <Button variant="contained" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </Box>
  );
}
