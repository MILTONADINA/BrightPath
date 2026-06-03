import { ReactNode } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Box } from "@mui/material";

interface ResponsiveCardProps {
  title: string;
  description?: string;
  children: ReactNode;
  headerAction?: ReactNode;
  className?: string;
}

/**
 * Responsive card component that:
 * - Adapts header layout for mobile
 * - Ensures proper spacing across screen sizes
 * - Stacks actions vertically on mobile
 */
export function ResponsiveCard({
  title,
  description,
  children,
  headerAction,
  className
}: ResponsiveCardProps) {
  return (
    <Card className={className} sx={{ width: "100%" }}>
      <CardHeader sx={{ display: { sm: "flex" }, flexDirection: { sm: "column" }, gap: { sm: 0.5 } }}>
        <Box sx={{ display: "flex", flexDirection: { xs: "column", sm: "row" }, alignItems: { sm: "center" }, justifyContent: { sm: "space-between" }, gap: { sm: 1 } }}>
          <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5, flex: 1, minWidth: 0 }}>
            <CardTitle sx={{ fontSize: { md: "1.5rem" }, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {title}
            </CardTitle>
            {description && (
              <CardDescription sx={{ fontSize: { sm: "0.875rem" } }}>
                {description}
              </CardDescription>
            )}
          </Box>
          {headerAction && (
            <Box sx={{ display: "flex", flexWrap: { sm: "nowrap" }, gap: 1, flexShrink: { sm: 0 } }}>
              {headerAction}
            </Box>
          )}
        </Box>
      </CardHeader>
      <CardContent sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {children}
      </CardContent>
    </Card>
  );
}
