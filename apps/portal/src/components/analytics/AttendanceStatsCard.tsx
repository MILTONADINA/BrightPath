import React from "react";
import Box from "@mui/material/Box";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export const AttendanceStatsCard = React.memo(function AttendanceStatsCard() {
  const stats = [
    { label: "Present", value: 92.3, color: "bg-green-500" },
    { label: "Absent", value: 5.2, color: "bg-red-500" },
    { label: "Late", value: 2.5, color: "bg-yellow-500" },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Attendance Breakdown</CardTitle>
      </CardHeader>
      <CardContent sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 2 } }}>
        {stats.map((stat) => (
          <Box key={stat.label} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: { xs: '1rem', sm: '0.875rem' } }}>
              <Box component="span" sx={{ fontWeight: 500 }}>{stat.label}</Box>
              <Box component="span" sx={{ fontWeight: 700, fontSize: { xs: '1.125rem', sm: '1rem' } }}>{stat.value}%</Box>
            </Box>
            <Progress value={stat.value} sx={{ height: { md: 8 } }} />
          </Box>
        ))}
      </CardContent>
    </Card>
  );
});
