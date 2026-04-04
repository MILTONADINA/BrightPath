/**
 * Skip to Content Link Component
 *
 * Provides keyboard navigation shortcut to skip to main content.
 * Hidden by default, visible on focus (Tab key).
 *
 * WCAG 2.2 Level A requirement for keyboard accessibility.
 * Uses MUI sx prop — no Tailwind.
 */

import Box from "@mui/material/Box";

interface SkipToContentProps {
  /**
   * ID of the main content element to skip to
   * @default "main-content"
   */
  targetId?: string;

  /**
   * Link text
   * @default "Skip to main content"
   */
  label?: string;
}

export function SkipToContent({
  targetId = "main-content",
  label = "Skip to main content",
}: SkipToContentProps) {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const target = document.getElementById(targetId);
    if (target) {
      target.focus();
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <Box
      component="a"
      href={`#${targetId}`}
      onClick={handleClick}
      sx={{
        position: "absolute",
        left: "-9999px",
        top: "auto",
        width: "1px",
        height: "1px",
        overflow: "hidden",
        "&:focus": {
          position: "fixed",
          top: 8,
          left: 8,
          width: "auto",
          height: "auto",
          overflow: "visible",
          zIndex: 9999,
          bgcolor: "background.paper",
          color: "text.primary",
          p: 2,
          borderRadius: 1,
          boxShadow: 3,
          fontWeight: 500,
          fontSize: "0.875rem",
          textDecoration: "none",
          outline: "2px solid",
          outlineColor: "primary.main",
          outlineOffset: 2,
        },
      }}
    >
      {label}
    </Box>
  );
}
