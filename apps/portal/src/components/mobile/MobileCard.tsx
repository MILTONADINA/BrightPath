import React, { ReactNode } from "react";
import { onActivate } from "@/lib/a11y/activate";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Box } from "@mui/material";

interface MobileCardProps {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  onClick?: () => void;
  showArrow?: boolean;
  className?: string;
}

export const MobileCard = React.memo(function MobileCard({
  title,
  icon,
  children,
  onClick,
  showArrow = false,
  className,
}: MobileCardProps) {
  return (
    <Card

      sx={{
        transition: 'all 150ms',
        ...(onClick && { cursor: 'pointer', '&:hover': { boxShadow: 4 } }),
      }}
      className={className}
      onClick={onClick} role={onClick ? "button" : undefined} tabIndex={onClick ? 0 : undefined} onKeyDown={onClick ? onActivate(onClick) : undefined}>
      <CardHeader sx={{ pb: 1.5 }}>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '1rem' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {icon}
            {title}
          </Box>
          {showArrow && <ChevronRightIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />}
        </CardTitle>
      </CardHeader>
      <CardContent sx={{ pt: 0 }}>{children}</CardContent>
    </Card>
  );
});