import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { Card, CardContent } from "@/components/ui/card";
import { SvgIconComponent } from "@mui/icons-material";
import { Skeleton } from "@/components/ui/skeleton";
interface QuickStatsProps {
  stats: Array<{
    label: string;
    value: string | number;
    icon: SvgIconComponent;
    trend?: {
      value: number;
      isPositive: boolean;
    };
    color?: string;
  }>;
  isLoading?: boolean;
}

export const QuickStats = React.memo(function QuickStats({ stats, isLoading }: QuickStatsProps) {
  if (isLoading) {
    return (
      <Box sx={{ display: 'grid', gap: { xs: 3, sm: 2.5, lg: 2 }, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}>
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardContent sx={{ p: { lg: 3 } }}>
              <Skeleton sx={{ height: { md: 80 }, width: '100%' }} />
            </CardContent>
          </Card>
        ))}
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'grid', gap: { xs: 3, sm: 2.5, lg: 2 }, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}>
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.label} sx={{ transition: 'box-shadow 150ms', touchAction: 'manipulation', '&:hover': { boxShadow: 4 } }}>
            <CardContent sx={{ p: { lg: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: { xs: 2.5, sm: 2, md: 1.5 } }}>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{stat.label}</Typography>
                  <Typography sx={{ fontSize: { xs: '1.875rem', sm: '1.5rem' }, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', mt: 0.5 }}>{stat.value}</Typography>
                  {stat.trend && (
                    <Typography
                      sx={{
                        fontSize: { xs: '1rem', sm: '0.875rem', md: '0.75rem' },
                        fontWeight: 500,
                        color: stat.trend.isPositive ? 'success.main' : 'error.main',
                        mt: 0.5,
                      }}
                    >
                      {stat.trend.isPositive ? "+" : ""}
                      {stat.trend.value}%
                    </Typography>
                  )}
                </Box>
                <Box
                  sx={{ p: { xs: 2, sm: 1.75, md: 1.5 }, borderRadius: '50%', flexShrink: 0 }}
                >
                  <Icon sx={{ height: { xs: '2rem', sm: '1.75rem', md: '1.5rem' }, width: { xs: '2rem', sm: '1.75rem', md: '1.5rem' } }} />
                </Box>
              </Box>
            </CardContent>
          </Card>
        );
      })}
    </Box>
  );
});
