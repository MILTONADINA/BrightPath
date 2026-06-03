/**
 * Support Tickets - Stats Cards
 */

import SupportAgentIcon from "@mui/icons-material/SupportAgent";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Box from "@mui/material/Box";

interface SupportTicketStatsCardsProps {
  totalCount: number;
  openCount: number;
  inProgressCount: number;
  resolvedCount: number;
}

export function SupportTicketStatsCards({
  totalCount,
  openCount,
  inProgressCount,
  resolvedCount,
}: SupportTicketStatsCardsProps) {
  return (
    <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' }, display: 'grid', gap: 2 }}>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Tickets</CardTitle>
          <SupportAgentIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalCount}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Open</CardTitle>
          <ErrorIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'blue.600' }}>{openCount}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>In Progress</CardTitle>
          <AccessTimeIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>{inProgressCount}</Box>
        </CardContent>
      </Card>
      <Card>
        <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
          <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Resolved</CardTitle>
          <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{resolvedCount}</Box>
        </CardContent>
      </Card>
    </Box>
  );
}
