import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { SvgIconProps } from "@mui/material/SvgIcon";
interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ComponentType<SvgIconProps>;
  description?: string;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  iconColor?: string;
  iconBgColor?: string;
}

export const StatCard = React.memo(function StatCard({
  title,
  value,
  icon: Icon,
  description,
  trend,
  iconColor = "primary.main",
  iconBgColor = "action.hover",
}: StatCardProps) {
  return (
    <Card sx={{ transition: 'all 300ms', cursor: 'pointer', '&:hover': { boxShadow: 8, transform: 'translateY(-4px)' } }}>
      <CardHeader sx={{ pb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', transition: 'color 150ms' }}>
            {title}
          </Typography>
          <Box sx={{ display: 'flex', height: '2.5rem', width: '2.5rem', alignItems: 'center', justifyContent: 'center', borderRadius: 2, bgcolor: iconBgColor, transition: 'all 300ms' }}>
            <Icon sx={{ height: '1.25rem', width: '1.25rem', color: iconColor, transition: 'transform 300ms' }} />
          </Box>
        </Box>
      </CardHeader>
      <CardContent>
        <Box sx={{ '& > * + *': { mt: 0.5 } }}>
          <Typography sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{value}</Typography>
          {description && (
            <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{description}</Typography>
          )}
          {trend && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.75rem' }}>
              <Box
                component="span"
                sx={{
                  fontWeight: 500,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 0.25,
                  color: trend.isPositive ? 'success.main' : 'error.main',
                }}
              >
                <Box component="span" sx={{ fontSize: '1.125rem', lineHeight: 1 }}>
                  {trend.isPositive ? "↑" : "↓"}
                </Box>
                {Math.abs(trend.value)}%
              </Box>
              <Box component="span" sx={{ color: 'text.secondary' }}>from last period</Box>
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  );
});
